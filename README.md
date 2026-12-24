# FactoryFlow

소규모 골판지 상자 제조 현장의 **기준정보(품목·거래처·BOM), 작업지시, 생산실적, 재고 수불**을 하나의 웹 시스템으로 통합한 Mini MES입니다.

[![CI](https://github.com/eorha456-bot/factoryflow-mes/actions/workflows/ci.yml/badge.svg)](https://github.com/eorha456-bot/factoryflow-mes/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/Live_Demo-factoryflow--web.onrender.com-232629?logo=render&logoColor=white)](https://factoryflow-web.onrender.com)
![Tests](https://img.shields.io/badge/Tests-64_Passed-166534)
![Stack](https://img.shields.io/badge/Java_25_|_Spring_Boot_4.2_|_React_19-b07d46)

- **라이브 데모**: https://factoryflow-web.onrender.com *(무료 서버 절전 해제 시 최초 접속 30~50초 대기)*

| 역할 | 아이디 | 비밀번호 | 권한 |
| --- | :---: | :---: | --- |
| 생산 관리자 (`ADMIN`) | `admin` | `admin1234` | 기준정보·작업지시 발행·재고 실사조정 포함 전체 기능 |
| 현장 작업자 (`WORKER`) | `worker` | `worker1234` | 조회 전체, 작업 시작/일시정지/재개/실적 등록, 자재 입출고 |

![대시보드 화면](docs/assets/dashboard.png)

---

## 1. 문제 정의 & 핵심 설계

수기 작업지시서와 엑셀로 재고를 따로 적는 환경에서는 **원단 차감 누락, 정지 사유 공유 지연, 안전재고 미달 인지 지연**이 반복됩니다.

- **단일 트랜잭션 정합성**: 생산실적 등록 시 원재료 차감(`PRODUCTION_OUT`), 완제품 증가(`PRODUCTION_IN`), 수불 이력 저장, 목표 달성 시 자동 `COMPLETED` 전환을 하나의 `@Transactional`로 처리합니다. 재고 부족 시 전체 롤백됩니다.
- **이중 상태 검증**: 일시정지(`PAUSED`) 작업에 대한 실적 등록은 UI뿐 아니라 도메인 엔티티([`WorkOrder.recordProduction`](src/main/java/com/lgb/factoryflow/domain/production/entity/WorkOrder.java))에서 최종 차단합니다.
- **동시성 & 감사 추적**: `Inventory`·`WorkOrder`에 `@Version`(낙관적 락)을 두고, 모든 수량 변동은 `InventoryHistory`와 함께 기록합니다.

---

## 2. 핵심 동작 시연 (GIF)

### ① BOM 연동 생산실적 등록 (미리보기 → 확인 모달)
양품/불량 수량을 입력하면 원재료 예상 소모량과 잔여/부족 여부가 실시간으로 계산되며, 등록 시 단일 `@Transactional`로 차감·입고·수불 이력이 함께 처리됩니다.

![BOM 연동 생산실적 등록](docs/assets/01-production-bom.gif)

### ② 작업지시 일시정지(`PAUSED`) & 경고 연동
진행 중 작업에 원터치 사유를 기록해 일시정지하면 사이드바 알림 배지와 대시보드 상단 이상 징후 배너가 즉시 갱신됩니다.

![작업지시 일시정지 및 대시보드 경고 연동](docs/assets/02-pause-alert.gif)

### ③ 재고 입출고 · 안전재고 미만 필터 · 수불 이력 검색
출고 탭 전환, 안전재고 미만 품목 필터링, 수불 이력 키워드 검색 및 CSV 내보내기를 지원합니다.

![재고 입출고 및 안전재고 필터](docs/assets/03-inventory-flow.gif)

### ④ 역할별 화면 제어 (RBAC: `WORKER` vs `ADMIN`)
Spring Security JWT 기반으로 현장 작업자(`WORKER`)의 기준정보 변경을 제한하고, 좌측 하단 고정 영역에 현재 로그인 계정과 권한을 표시합니다.

![권한별 화면 제어](docs/assets/04-rbac-flow.gif)

---

## 3. 아키텍처 & DB 구조

```text
React 19 + Vite (Render Static Site)
        │ HTTPS · Bearer JWT
        ▼
Spring Boot 4.2 / Java 25 (Render Free Docker)
        │ Spring Data JPA · @Transactional · OSIV off
        ▼
TiDB Cloud Starter / MySQL 8.0 호환 (8개 테이블)
```

- **8개 테이블**: `users`, `items`, `partners`, `boms`, `inventories` (`items` 1:1, `@Version`), `inventory_histories`, `work_orders` (`@Version`), `production_results`
- **공통 응답**: `ApiResponse<T>` (`{ success, message, data }`)
- **주요 API**: `/api/health`, `/api/auth/{login,me}`, `/api/dashboard`, `/api/items`, `/api/partners`, `/api/boms`, `/api/inventories/{inbound,outbound,adjust,histories}`, `/api/work-orders/{id}/{status,results}`

---

## 4. 트러블슈팅 & 설계 결정

### `ENUM` 컬럼 확장 오류
- **문제**: `WorkOrderStatus`에 `PAUSED` 추가 시 `Data truncated for column 'status'` 오류 발생
- **원인**: Hibernate가 `@Enumerated(EnumType.STRING)`을 MySQL `ENUM`으로 생성해 `ddl-auto=update`가 기존 목록을 확장하지 못함
- **해결**: `columnDefinition = "varchar(30)"` 명시 및 비파괴 `ALTER TABLE` 마이그레이션 적용

### 미존재 경로 `500` 응답
- **문제**: Spring Boot 4에서 백엔드 루트(`/`) 등 미등록 경로 요청 시 `404`가 아닌 `500` 반환
- **원인**: `NoResourceFoundException`이 전역 `Exception` 핸들러로 폴백됨
- **해결**: `404`/`405` 전용 핸들러 분리 및 [`HealthControllerTest`](src/test/java/com/lgb/factoryflow/global/HealthControllerTest.java) 회귀 검증 추가

### 해외 컨테이너 날짜 오차
- **문제**: 해외 리전 배포 시 일일 생산 집계(`LocalDate.now()`) 날짜가 한국 시간과 어긋남
- **원인**: 컨테이너 기본 시간대가 UTC로 설정되어 있음
- **해결**: `Dockerfile`에 `-Duser.timezone=Asia/Seoul` 고정

### 커넥션 점유 & 동시성
- **문제**: 요청 처리 중 DB 커넥션 장기 점유 및 동시 수정 시 재고 덮어쓰기 위험
- **원인**: 기본 OSIV 활성화 및 동시 업데이트 충돌 제어 부재
- **해결**: `spring.jpa.open-in-view=false` 적용, 조회(`readOnly = true`)/변경 트랜잭션 분리, `Inventory`·`WorkOrder`에 `@Version` 낙관적 락 적용

### UI 디자인 토큰 분리
- **문제**: 스타일 파일 곳곳에 하드코딩된 색상과 기본 템플릿 느낌으로 일관성·유지보수성 저하
- **원인**: 공통 시맨틱 컬러·반경·스켈레톤 변수 체계 부재
- **해결**: 외부 UI 라이브러리 없이 `tokens.css`(Kraft & Steel)로 변수를 일원화하고 `tabular-nums`·고정폭 코드·가로 액션 배치로 표 밀도 개선

---

## 5. 기술 스택 · 테스트 · 로컬 실행

- **Backend**: Java 25, Spring Boot 4.2.0, Spring Security 7 (Stateless JWT), Spring Data JPA, MySQL 8.0 / TiDB Cloud
- **Frontend**: React 19, Vite 6, React Router 7, 순수 CSS 디자인 토큰
- **Test**: `./gradlew test` — **20개 스위트 / 64개 테스트 통과** (도메인·서비스 단위, MockMvc/Security/CORS 슬라이스, `@SpringBootTest` 통합)

```powershell
# 1. 백엔드 실행 (src/main/resources/application-local.properties 및 MySQL 필요)
$env:DB_USERNAME="factoryflow_user"
$env:DB_PASSWORD="your-password"
.\gradlew.bat bootRun

# 2. 프론트엔드 실행 (http://localhost:5173)
cd frontend
npm install
npm run dev
```

- 시연 데이터: [`docs/sample-data.sql`](docs/sample-data.sql) (안전재고 미만 3건, 일시정지 2건, 5대 상태 작업지시 8건 등)
- 배포·설계 문서: [`docs/deployment-guide.md`](docs/deployment-guide.md) · [`docs/project-overview.md`](docs/project-overview.md) · [`docs/requirements.md`](docs/requirements.md) · [`docs/development-roadmap.md`](docs/development-roadmap.md) · [`AGENTS.md`](AGENTS.md)
