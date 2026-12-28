# FactoryFlow

골판지 상자 제조 현장용 **Mini MES**입니다. (개인 프로젝트 / 기획·개발·배포 1인 수행)

- **개발 기간**: 2026.11 ~ 2026.12
- **실배포 주소**: https://factoryflow-web.onrender.com *(무료 서버 특성상 첫 접속 시 30~50초 정도 로딩이 소요될 수 있습니다.)*

[![CI](https://github.com/eorha456-bot/factoryflow-mes/actions/workflows/ci.yml/badge.svg)](https://github.com/eorha456-bot/factoryflow-mes/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/Live_Demo-factoryflow--web.onrender.com-232629?logo=render&logoColor=white)](https://factoryflow-web.onrender.com)
![Tests](https://img.shields.io/badge/Tests-64_Passed-166534)
![Stack](https://img.shields.io/badge/Java_25_|_Spring_Boot_4.2_|_React_19-b07d46)

| 역할 | 아이디 | 비밀번호 | 권한 |
| --- | :---: | :---: | --- |
| 생산 관리자 (`ADMIN`) | `admin` | `admin1234` | 기준정보·작업지시 발행·재고 실사조정 포함 전체 기능 |
| 현장 작업자 (`WORKER`) | `worker` | `worker1234` | 조회 전체, 작업 시작/일시정지/재개/실적 등록, 자재 입출고 |

---

## 1. 프로젝트 배경

**(주)서울지공** 골판지 상자 제조 현장에서 **3년 3개월간 근무**하며 사무실에서 인쇄한 A4 작업지시서를 직접 확인하고, 생산 후 물량을 수기로 집계하면서 재고 오차가 누적되는 불편을 겪었습니다. 기준정보(품목·거래처·BOM), 작업지시, 생산실적, 재고 수불을 한곳에서 관리하는 웹 시스템으로 이 과정을 옮겼습니다.

---

## 2. 핵심 기능 시연

### 1) BOM 연동 생산실적 등록
![BOM 연동 생산실적 등록 시연](docs/assets/01-production-bom.gif)

### 2) 작업지시 일시정지(`PAUSED`) & 경고 연동
![작업지시 일시정지 및 경고 연동 시연](docs/assets/02-pause-alert.gif)

### 3) 재고 입출고 · 안전재고 미만 필터
![재고 입출고 및 안전재고 필터 시연](docs/assets/03-inventory-flow.gif)

### 4) 권한별 화면 제어 (RBAC: `WORKER` vs `ADMIN`)
![권한별 화면 제어 시연](docs/assets/04-rbac-flow.gif)

<details>
<summary><strong>고해상도 정적 스크린샷 (입사지원서·인쇄용 캡처) 펼치기</strong></summary>

- **실시간 생산·재고 관제 대시보드 (`/`)**  
  ![실시간 생산·재고 관제 대시보드](docs/assets/portfolio-01-dashboard.png)
- **작업지시 및 일시정지 현장 제어 (`/production`)**  
  ![작업지시 및 일시정지 현장 제어](docs/assets/portfolio-02-production.png)
- **재고 입출고 · 안전재고 미만 경고 및 CSV 내보내기 (`/inventories`)**  
  ![재고 입출고 및 안전재고 미만 경고](docs/assets/portfolio-03-inventory.png)

</details>

---

## 3. 주요 기능 & 구현 포인트

### 1) BOM 기반 생산실적 ↔ 재고 자동 연동
- 작업지시에 양품·불량 실적을 등록하면 **단일 `@Transactional`** 안에서 원재료 자동 차감(`PRODUCTION_OUT`), 완제품 입고(`PRODUCTION_IN`), `InventoryHistory` 수불 이력 저장, 목표 달성 시 자동 `COMPLETED` 전환을 한 번에 처리합니다.
- 원재료가 부족하면 전체 트랜잭션을 롤백해 음수 재고를 막고, `Inventory`·`WorkOrder`에 `@Version`(낙관적 락)을 적용해 동시 수정 충돌을 방지합니다.
- 화면에서는 입력 즉시 BOM 예상 원재료 소모량과 부족 여부를 미리 보여 주되, 최종 검증은 서버에서 수행합니다.

### 2) 현장 돌발 상황(일시정지) 이중 검증 및 실시간 경보
- 원단 부족·설비 점검 시 원터치 사유(5종) 또는 직접 입력으로 작업을 `PAUSED` 상태로 전환합니다.
- 일시정지 중 생산실적 오입력은 화면뿐 아니라 도메인 엔티티([`WorkOrder.recordProduction`](src/main/java/com/lgb/factoryflow/domain/production/entity/WorkOrder.java))에서도 차단합니다.
- 상태가 바뀌면 사이드바 알림 배지와 대시보드 상단 이상 징후 배너에 바로 반영됩니다.

### 3) 역할 기반 권한 분리 및 현장 맞춤 UI/UX
- Spring Security + Stateless JWT로 **`ADMIN`**(기준정보·작업지시 발행·재고 실사 조정)과 **`WORKER`**(작업 제어·실적 등록·자재 입출고) 권한을 분리해 현장 오조작을 줄입니다(`401`/`403` 구분).
- 별도 UI 라이브러리 없이 `tokens.css`(Kraft & Steel)로 색상·반경·스켈레톤 변수를 정리하고, `tabular-nums`, 고정폭 코드, 큰 버튼 현장 터치 모드, UTF-8 BOM CSV 다운로드를 적용했습니다.
- JUnit 5·Mockito·MockMvc·`@SpringBootTest` 기준 **20개 테스트 스위트 / 64개 자동화 테스트**를 통과했고, GitHub Actions CI로 빌드·테스트를 자동 검증합니다.

---

## 4. 아키텍처 & DB 구조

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

## 5. 트러블슈팅

### ① 작업지시 상태 추가 시 DB 저장 오류
- **원인**: Hibernate가 `@Enumerated(EnumType.STRING)`을 MySQL `ENUM`으로 생성해 `ddl-auto=update`로 기존 상태 목록을 확장하지 못했습니다.
- **문제**: `WorkOrderStatus`에 `PAUSED` 상태를 추가한 뒤 통합 테스트에서 `Data truncated for column 'status'` 오류가 발생했습니다.
- **해결**: `columnDefinition = "varchar(30)"`을 명시하고 비파괴 `ALTER TABLE` 마이그레이션을 적용해 상태 확장에 유연하도록 수정했습니다.

### ② 없는 주소 요청 시 서버 오류(500) 반환
- **원인**: Spring Boot 4에서 발생하는 `NoResourceFoundException`이 전역 `Exception` 핸들러로 빠졌습니다.
- **문제**: 백엔드 루트(`/`) 등 등록되지 않은 주소로 요청할 때 `404`가 아닌 `500 Internal Server Error`가 반환됐습니다.
- **해결**: `404`/`405` 전용 핸들러를 `GlobalExceptionHandler`에 분리하고 [`HealthControllerTest`](src/test/java/com/lgb/factoryflow/global/HealthControllerTest.java)로 회귀 검증을 추가했습니다.

### ③ 배포 환경 시간대 차이로 인한 집계 오차
- **원인**: 해외 리전 컨테이너의 기본 시간대가 `UTC`로 설정되어 있었습니다.
- **문제**: 일일 생산 집계(`LocalDate.now()`) 기준일이 한국 날짜와 어긋나는 문제가 발생했습니다.
- **해결**: `Dockerfile`에 `-Duser.timezone=Asia/Seoul`을 고정해 서버·집계 기준 시간을 한국 시간으로 맞췄습니다.

### ④ DB 연결 장기 점유 및 동시 수정 충돌 대응
- **원인**: 기본 OSIV 설정이 켜져 있고, 재고·작업지시 동시 수정에 대한 충돌 제어가 없었습니다.
- **문제**: 요청 처리 중 DB 커넥션을 오래 점유하고, 동시에 수정할 때 데이터가 덮어씌워질 위험이 있었습니다.
- **해결**: `spring.jpa.open-in-view=false`를 적용해 커넥션 점유를 줄이고, 조회(`readOnly = true`)/변경 트랜잭션 분리와 `@Version` 낙관적 락을 적용했습니다.

---

## 6. 기술 스택

- **Backend**: Java 25, Spring Boot 4.2, Spring Security(JWT), Spring Data JPA, MySQL 8.0 / TiDB Cloud, JUnit 5
- **Frontend**: React 19, Vite, React Router 7, CSS 디자인 토큰
- **Infra / CI**: Docker, GitHub Actions, Render

---

## 7. 테스트 & 로컬 실행

- **테스트**: `./gradlew test` — **20개 테스트 스위트 / 64개 테스트 통과**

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
- 배포·설계 문서: [`docs/deployment-guide.md`](docs/deployment-guide.md) · [`docs/project-overview.md`](docs/project-overview.md) · [`docs/requirements.md`](docs/requirements.md) · [`docs/development-roadmap.md`](docs/development-roadmap.md)
