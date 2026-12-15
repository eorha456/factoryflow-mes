package com.lgb.factoryflow.global.security;

import com.lgb.factoryflow.domain.auth.controller.AuthController;
import com.lgb.factoryflow.domain.auth.dto.AuthUserResponse;
import com.lgb.factoryflow.domain.auth.entity.User;
import com.lgb.factoryflow.domain.auth.entity.UserRole;
import com.lgb.factoryflow.domain.auth.service.AuthService;
import com.lgb.factoryflow.domain.inventory.controller.InventoryController;
import com.lgb.factoryflow.domain.inventory.dto.InventoryHistoryResponse;
import com.lgb.factoryflow.domain.inventory.service.InventoryService;
import com.lgb.factoryflow.domain.item.controller.ItemController;
import com.lgb.factoryflow.domain.item.dto.ItemResponse;
import com.lgb.factoryflow.domain.item.entity.ItemType;
import com.lgb.factoryflow.domain.item.service.ItemService;
import com.lgb.factoryflow.domain.production.controller.WorkOrderController;
import com.lgb.factoryflow.domain.production.dto.WorkOrderResponse;
import com.lgb.factoryflow.domain.production.entity.WorkOrderStatus;
import com.lgb.factoryflow.domain.production.service.ProductionService;
import com.lgb.factoryflow.global.HealthController;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import java.util.List;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.given;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@WebMvcTest({
        HealthController.class,
        AuthController.class,
        ItemController.class,
        InventoryController.class,
        WorkOrderController.class
})
@WithSecurityConfig
class SecurityAuthorizationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JwtTokenProvider jwtTokenProvider;

    @MockitoBean
    private AuthService authService;

    @MockitoBean
    private ItemService itemService;

    @MockitoBean
    private InventoryService inventoryService;

    @MockitoBean
    private ProductionService productionService;

    private String bearerToken(String username, UserRole role) {
        User user = User.builder()
                .username(username)
                .passwordHash("hashed")
                .displayName(role.getDescription())
                .role(role)
                .active(true)
                .build();
        return "Bearer " + jwtTokenProvider.createToken(user);
    }

    @Test
    @DisplayName("미인증 요청은 /api/health 외 보호 API에서 401 Unauthorized JSON을 반환한다")
    void unauthenticatedRequestsBlockedExceptPublic() throws Exception {
        mockMvc.perform(get("/api/health"))
                .andExpect(status().isOk());

        mockMvc.perform(get("/api/items"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false))
                .andExpect(jsonPath("$.message").exists());

        mockMvc.perform(get("/api/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.success").value(false));
    }

    @Test
    @DisplayName("WORKER 권한 토큰으로 조회·현장 입출고·작업 상태변경은 허용되고, 관리자 전용 쓰기 API는 403 차단된다")
    void workerRoleAccessRulesEnforced() throws Exception {
        String workerAuth = bearerToken("worker", UserRole.WORKER);

        given(itemService.getItems(null, null)).willReturn(List.of());
        given(inventoryService.inbound(any())).willReturn(InventoryHistoryResponse.builder().id(1L).build());
        given(productionService.updateWorkOrderStatus(eq(1L), any()))
                .willReturn(WorkOrderResponse.builder().id(1L).status(WorkOrderStatus.PAUSED).build());
        given(authService.getCurrentUser("worker")).willReturn(
                AuthUserResponse.builder()
                        .username("worker")
                        .displayName("현장 작업자")
                        .role(UserRole.WORKER)
                        .roleDescription("현장 작업자")
                        .build()
        );

        // 허용: 내 정보, 품목 조회, 자재 입고, 작업 상태 변경
        mockMvc.perform(get("/api/auth/me").header(HttpHeaders.AUTHORIZATION, workerAuth))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.role").value("WORKER"));

        mockMvc.perform(get("/api/items").header(HttpHeaders.AUTHORIZATION, workerAuth))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/inventories/inbound")
                        .header(HttpHeaders.AUTHORIZATION, workerAuth)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"itemId\": 1, \"quantity\": 10, \"remark\": \"입고\"}"))
                .andExpect(status().isCreated());

        mockMvc.perform(patch("/api/work-orders/1/status")
                        .header(HttpHeaders.AUTHORIZATION, workerAuth)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\": \"PAUSED\", \"reason\": \"설비 점검\"}"))
                .andExpect(status().isOk());

        // 차단(403): 품목 등록, 작업지시 신규 발행, 재고 실사 강제 조정
        mockMvc.perform(post("/api/items")
                        .header(HttpHeaders.AUTHORIZATION, workerAuth)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"itemCode\":\"RM-1\",\"itemName\":\"원단\",\"itemType\":\"RAW_MATERIAL\",\"unit\":\"매\",\"safetyStock\":10}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.success").value(false));

        mockMvc.perform(post("/api/work-orders")
                        .header(HttpHeaders.AUTHORIZATION, workerAuth)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"itemId\":1,\"targetQuantity\":100,\"plannedDate\":\"2026-12-15\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.success").value(false));

        mockMvc.perform(post("/api/inventories/adjust")
                        .header(HttpHeaders.AUTHORIZATION, workerAuth)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"itemId\":1,\"targetQuantity\":50,\"remark\":\"실사\"}"))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.success").value(false));
    }

    @Test
    @DisplayName("ADMIN 권한 토큰은 품목 등록 및 재고 실사 조정 등 모든 관리자 API를 호출할 수 있다")
    void adminRoleAccessAllowed() throws Exception {
        String adminAuth = bearerToken("admin", UserRole.ADMIN);

        given(itemService.createItem(any())).willReturn(
                ItemResponse.builder().id(1L).itemCode("RM-NEW").itemType(ItemType.RAW_MATERIAL).build()
        );
        given(inventoryService.adjust(any())).willReturn(InventoryHistoryResponse.builder().id(2L).build());

        mockMvc.perform(post("/api/items")
                        .header(HttpHeaders.AUTHORIZATION, adminAuth)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"itemCode\":\"RM-NEW\",\"itemName\":\"원단\",\"itemType\":\"RAW_MATERIAL\",\"unit\":\"매\",\"safetyStock\":10}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true));

        mockMvc.perform(post("/api/inventories/adjust")
                        .header(HttpHeaders.AUTHORIZATION, adminAuth)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"itemId\":1,\"targetQuantity\":50,\"remark\":\"월말 실사\"}"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.success").value(true));
    }
}
