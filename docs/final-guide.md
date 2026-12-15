# FactoryFlow Mini MES 최종 종합 가이드 (Final Handbook)

> **문서 목적**: 이 문서 하나만으로 **FactoryFlow 프로젝트의 전체 구조·동작 원리·실행 및 시연 방법·대상별(사용자/비전공자/전공자) 설명 전략**을 완벽히 파악할 수 있도록 정리한 최종 핸드북입니다.  
> **기준 버전**: `v1.1` (영구 무료 클라우드 실배포 완료 · Spring Security 7 JWT RBAC · 백엔드 64개 자동화 테스트 · GitHub Actions CI 적용)  
> **실시간 체험 (Live Demo)**: https://factoryflow-web.onrender.com *(관리자 `admin`/`admin1234`, 작업자 `worker`/`worker1234`)*

---

## 목차
1. [프로젝트 한눈에 보기](#1-프로젝트-한눈에-보기)
2. [전체 시스템 아키텍처 & REST API 흐름](#2-전체-시스템-아키텍처--rest-api-흐름)
3. [폴더 및 파일 구조 완전 해설](#3-폴더-및-파일-구조-완전-해설)
4. [핵심 비즈니스 로직 & 설계 원리](#4-핵심-비즈니스-로직--설계-원리)
5. [로컬 실행 · 테스트 · 5분 시연 절차](#5-로컬-실행--테스트--5분-시연-절차)
6. [대상별 설명 가이드 (실무자 · 비전공자 · 전공자/면접관)](#6-대상별-설명-가이드-실무자--비전공자--전공자면접관)
7. [완성 현황 & 추후 v2.0 확장 로드맵](#7-완성-현황--추후-v20-확장-로드맵)

---

## 1. 프로젝트 한눈에 보기

### 1) 한 줄 정의
**FactoryFlow**는 수기 장부와 엑셀로 관리하던 **소규모 골판지 상자 제조업체의 기준정보·BOM·작업지시·생산실적·재고 수불을 웹 기반으로 통합 관리하는 풀스택 Mini MES(제조실행시스템)**입니다.

### 2) 해결하려는 공장 현장의 4가지 문제
| 기존 수기·엑셀 관리의 문제 | FactoryFlow의 해결 방식 |
|---|---|
| 상자를 생산해도 원단·접착제 차감을 누락해 장부 재고와 실재고가 불일치 | 생산실적 등록 시 **BOM 기준으로 원재료 자동 차감 + 완제품 자동 증가**를 단일 트랜잭션으로 처리 |
| 원재료가 부족한데도 생산이 입력되어 음수 재고 발생 | **BOM 실시간 미리보기 + 서버 트랜잭션 롤백**으로 음수 재고 원천 차단 |
| 설비 고장·원자재 부족으로 작업이 멈춰도 현황 공유가 안 되고 오입력 발생 | **`PAUSED`(일시정지) 상태와 원터치 사유 입력**, 정지 중 실적 등록 차단 및 대시보드 최상단 경고 |
| 여러 명이 동시에 수정하다 데이터 덮어쓰기 및 히스토리 분실 | **`@Version` 낙관적 락(409 충돌 방지)** + 모든 재고 변동의 **수불 이력(`InventoryHistory`) 강제 기록** |

### 3) 기술 스택 요약 (프레임워크 · 라이브러리 · 개발도구 구분)

| 영역 | 구분 | 기술 및 버전 | 역할 |
|---|---|---|---|
| **Backend** | 언어 | Java 25 (Temurin LTS) | 서버 비즈니스 로직 구현 |
| | 프레임워크 | Spring Boot 4.2.0 (`webmvc`, `data-jpa`, `security`, `validation`) | 내장 Tomcat 웹 서버, REST API, ORM, Stateless JWT RBAC, DTO 검증 |
| | 데이터베이스 | MySQL 8.0 / TiDB Cloud Starter (MySQL 8.0 호환) | 제조·인증 도메인 8개 핵심 테이블 영구 저장 |
| | 빌드/개발 도구 | Gradle 9.9.2, Lombok, Spring DevTools, JUnit 5 | 의존성 관리, JAR 패키징, 자동화 테스트(64건) |
| **Frontend** | UI 라이브러리 | React 19 + React Router 7 (JavaScript) | 로그인 + 6개 SPA 화면 및 도메인별 재사용 컴포넌트 |
| | 빌드/개발 도구 | Vite 6 | 고속 개발 서버(`:5173`) 및 프로덕션 정적 번들링 |
| | 스타일·유틸 | 순수 CSS(6개 모듈) · 내장 `fetch` · 자체 차트/CSV | 외부 무거운 UI/차트/엑셀 라이브러리 의존성 **0개** |
| **Infra / CI** | 배포 & 자동화 | Dockerfile (512MB 최적화), Render + TiDB Cloud, GitHub Actions CI | 카드 불필요 영구 무료 실배포 완료 + 푸시 시 64개 테스트/빌드 자동 검증 |

---

## 2. 전체 시스템 아키텍처 & REST API 흐름

### 1) 요청–응답 전체 흐름
백엔드는 화면(HTML)을 직접 그리지 않고 **JSON 데이터만 제공하는 REST API 서버**이며, 프론트엔드는 브라우저에서 동작하는 **React SPA**입니다.

```mermaid
flowchart LR
    User["공장 작업자 / 관리자\n(PC · 태블릿 브라우저)"]
    FE["React 19 + Vite SPA\n(localhost:5173)\nclient.js (fetch)"]
    Ctrl["Controller 계층\n(@RestController + @Valid)\nHTTP 요청 수신 & DTO 검증"]
    Svc["Service 계층\n(@Transactional)\n핵심 업무 규칙 & 트랜잭션"]
    Repo["Repository 계층\n(Spring Data JPA + @EntityGraph)\nSQL 조회·저장"]
    DB[("MySQL 8.0\nfactoryflow DB")]

    User --> FE
    FE -- "HTTP JSON 요청\n(GET/POST/PUT/PATCH/DELETE)" --> Ctrl
    Ctrl --> Svc
    Svc --> Repo
    Repo --> DB
    DB --> Repo
    Repo --> Svc
    Svc -- "Response DTO" --> Ctrl
    Ctrl -- "공통 JSON 응답\nApiResponse{success, message, data}" --> FE
    FE --> User
```

### 2) REST API 설계 규칙 (비전공자/초보자용 핵심 개념)
- **REST API란?** 프론트엔드(손님)와 백엔드(주방)가 **URL(자원)**과 **HTTP 메서드(동작)**로 약속된 메뉴판에 따라 JSON 데이터를 주고받는 통신 규약입니다.
  - `GET /api/work-orders` → 목록 조회 (읽기)
  - `POST /api/work-orders/{id}/results` → 생산실적 신규 등록 (생성)
  - `PUT /api/items/{id}` → 품목 정보 전체 수정 (수정)
  - `PATCH /api/work-orders/{id}/status` → 상태만 부분 변경 (부분 수정)
  - `DELETE /api/boms/{id}` → BOM 매핑 삭제 (삭제)
- **공통 응답 규격**: 모든 API 응답은 `ApiResponse<T>` (`{ "success": true, "message": "...", "data": ... }`) 형식으로 통일되어 프론트엔드([`client.js`](../frontend/src/api/client.js))가 일관되게 처리합니다.
- **DTO 분리 원칙**: DB 테이블과 연결된 JPA Entity를 Controller에서 직접 반환하지 않고, 반드시 요청/응답 전용 DTO(`*Request`, `*Response`)로 변환해 보안성과 유지보수성을 확보했습니다.

---

## 3. 폴더 및 파일 구조 완전 해설

### 1) 루트 디렉터리 구성
```text
factoryflow/
├─ .github/workflows/ci.yml             # GitHub Actions CI (MySQL 8.0 + 64개 테스트 + 프론트 빌드)
├─ src/main/java/com/lgb/factoryflow/   # Spring Boot 백엔드 소스 (74개 Java 파일)
├─ src/main/resources/                  # 설정 파일 (application.properties, prod, local.example)
├─ src/test/java/com/lgb/factoryflow/   # 자동화 테스트 (20개 스위트 / 64개 테스트)
├─ frontend/                            # React(Vite) 프론트엔드 SPA (38개 소스 파일)
├─ docs/                                # 설계 문서, SQL, 스크린샷, 최종 가이드
├─ Dockerfile                           # 백엔드 클라우드 배포용 멀티 스테이지 이미지 (512MB 최적화)
├─ build.gradle                         # 백엔드 의존성 및 빌드 설정
├─ AGENTS.md                            # 프로젝트 개발·안전·코딩 규칙
└─ README.md                            # GitHub 대문 포트폴리오 소개서 (Live Demo 포함)
```

### 2) 백엔드 패키지 구조 (`src/main/java/com/lgb/factoryflow/`)
기능(도메인) 중심으로 폴더를 나누고, 각 도메인 내부를 **5개 계층(`controller / service / repository / entity / dto`)**으로 일관되게 분리했습니다.

| 패키지 | 의미 및 주요 역할 | 핵심 파일 |
|---|---|---|
| `global/` | 프로젝트 전체 공통 기반 | `ApiResponse`, `GlobalExceptionHandler`, `SecurityConfig`(Spring Security 7 RBAC), `JwtTokenProvider`(HMAC-SHA256), `JwtAuthenticationFilter`, `WebConfig`(동적 CORS), `BaseTimeEntity`, `HealthController` |
| `domain/auth/` | 인증 및 역할 기반 접근 제어 | `User`(`users` 테이블, BCrypt), `UserRole`(`ADMIN`/`WORKER`), `AuthService`, `AuthController`(`POST /login`, `GET /me`), `AuthUserInitializer` |
| `domain/item/` | 품목(원재료·완제품) 기준정보 | `Item`, `ItemType`(`RAW_MATERIAL`/`FINISHED_GOOD`), `ItemService`, `ItemController` |
| `domain/partner/` | 거래처(매입처·납품처·겸용) 관리 | `Partner`, `PartnerType`, `PartnerService`, `PartnerController` |
| `domain/bom/` | 완제품 1개당 원재료 소요량(레시피) | `Bom`, `BomRepository`, `BomService`, `BomController` |
| `domain/inventory/` | 현재고 및 입출고·실사 수불 이력 | `Inventory`(`@Version` 낙관적 락), `InventoryHistory`, `InventoryTransactionType`(5대 유형), `InventoryService`, `InventoryController` |
| `domain/production/` | 작업지시 상태 제어 & 생산실적 연동 | `WorkOrder`(도메인 상태 머신 + `@Version`), `WorkOrderStatus`(5대 상태), `ProductionResult`, `ProductionService`, `WorkOrderController` |
| `domain/dashboard/` | 관제 KPI·경고·7일 생산 추이 집계 | `DashboardService`, `DashboardController`, `DashboardSummaryResponse`, `DailyProductionTrendResponse` |

### 3) 프론트엔드 폴더 구조 (`frontend/src/`)
단일 파일 비대화를 방지하기 위해 **페이지(데이터 조립) · 도메인별 하위 컴포넌트 · 공통 UI · 역할별 5개 CSS 모듈**로 깔끔하게 분리되어 있습니다.

| 폴더 / 파일 | 의미 및 담당 기능 |
|---|---|
| `main.jsx`, `App.jsx` | React 앱 진입점, `RequireAuth` 인증 가드 및 로그인 + 6개 페이지 라우팅(`/login`, `/`, `/items`, `/partners`, `/boms`, `/inventories`, `/production`) |
| `api/client.js`, `endpoints.js` | 내장 `fetch` 래퍼(`Authorization: Bearer` 자동 첨부·401 세션 만료 감지) 및 백엔드 API 호출 함수 모음 |
| `context/AuthContext.jsx`, `ToastContext.jsx` | 전역 로그인/역할(`isAdmin`) 상태 및 Toast 알림 관리 |
| `components/Layout.jsx` | 사이드바(실시간 알림 배지·로그인 사용자/역할·로그아웃), 상단 헤더, **현장 터치 모드** 토글, 콜드 스타트 안내 |
| `components/ui/` | 재사용 공통 UI 7종: `KpiCard`, `WeeklyProductionChart`(7일 추이 차트), `ConfirmModal`, `PauseWorkOrderModal`, `SearchSortBar`, `EmptyState`, `Icons` |
| `components/production/` | 생산 페이지 분리 컴포넌트 4종: `WorkOrderCreateCard`, `ProductionResultPanel`(BOM 실시간 미리보기), `WorkOrderTableCard`, `ProductionResultHistoryCard` |
| `components/inventory/` | 재고 페이지 분리 컴포넌트 3종: `InventoryTransactionCard`, `InventoryStockTableCard`, `InventoryHistoryCard` |
| `pages/` | `LoginPage` + 6개 화면 컨테이너: `DashboardPage`, `ProductionPage`, `InventoryPage`, `BomPage`, `ItemsPage`, `PartnersPage` |
| `styles/` | 역할·도메인별 6개 CSS 모듈(`tokens.css`, `layout.css`, `components.css`, `dashboard.css`, `production.css`, `auth.css`) + 진입점 `index.css` |
| `utils/format.js`, `csv.js` | 숫자·날짜 포맷, 탭 간 데이터 변경 알림, Windows Excel 한글 깨짐 방지 **UTF-8 BOM CSV 다운로드** |

---

## 4. 핵심 비즈니스 로직 & 설계 원리

### 1) BOM 기반 생산실적 ↔ 재고 자동 연동 (`ProductionService.recordProductionResult`)
작업자가 작업지시에 **양품(`goodQuantity`)과 불량(`defectQuantity`)**을 입력하면, **단일 `@Transactional` 안에서** 아래 4단계가 모두 성공하거나, 하나라도 실패하면 전부 롤백됩니다.

1. **작업지시 상태 검증**: `WAITING` 또는 `IN_PROGRESS`만 실적 등록 가능 (`PAUSED`, `COMPLETED`, `CANCELED`는 서버가 즉시 차단). `WAITING`이었다면 자동으로 `IN_PROGRESS`로 전환.
2. **원재료 자동 차감**: 완제품에 등록된 BOM을 조회해 **`(양품 + 불량) × 단위 소요량`**만큼 각 원재료 재고를 차감하고 `PRODUCTION_OUT` 수불 이력을 기록. *(불량품도 실제로 원단을 소모했기 때문에 총생산량 기준으로 차감!)*
   - 원재료가 1개라도 부족하면 `BusinessException` 발생 → **전체 트랜잭션 롤백(음수 재고 불가)**.
3. **완제품 자동 증가**: **양품 수량(`goodQuantity`)**만큼만 완제품 재고를 증가시키고 `PRODUCTION_IN` 수불 이력을 기록. *(불량품은 출고 가능한 완제품 재고에 넣지 않음!)*
4. **자동 완료 전환**: 누적 양품이 목표 수량 이상에 도달하면 작업지시 상태를 자동으로 `COMPLETED`로 변경.

### 2) 작업지시 5대 상태 머신 (`WorkOrder`)
상태 전이 규칙은 Service가 아닌 도메인 엔티티 `WorkOrder` 내부에 캡슐화해 잘못된 상태 변경을 원천 차단합니다.

```mermaid
stateDiagram-v2
    [*] --> WAITING : 작업지시 생성
    WAITING --> IN_PROGRESS : 작업 시작 / 첫 실적 등록
    WAITING --> CANCELED : 작업 취소 (실적 0건일 때만)
    IN_PROGRESS --> PAUSED : 일시정지 (사유 필수)
    PAUSED --> IN_PROGRESS : 작업 재개 (사유 해제)
    PAUSED --> COMPLETED : 수동 마감
    PAUSED --> CANCELED : 작업 취소 (실적 0건일 때만)
    IN_PROGRESS --> COMPLETED : 목표 달성 자동 완료 / 수동 마감
    COMPLETED --> [*]
    CANCELED --> [*]
```

### 3) 데이터 정합성 & 성능 보호 장치 4가지
- **낙관적 락(`@Version`)**: `Inventory`와 `WorkOrder`에 버전 필드를 두어 동시 수정 충돌 시 `GlobalExceptionHandler`가 HTTP `409 Conflict`를 반환해 덮어쓰기 방지.
- **N+1 쿼리 방지(`@EntityGraph`)**: 작업지시·재고·수불이력·생산실적 조회 리포지토리에 연관 엔티티를 한 번에 조인 조회.
- **단일 쿼리 7일 집계**: `DashboardService`는 최근 7일 생산 추이를 날짜마다 7번 조회하지 않고 `baseDate - 6 ~ baseDate` 구간을 **쿼리 1회**로 가져와 일자별 버킷으로 집계.
- **OSIV 비활성화(`spring.jpa.open-in-view=false`)**: Controller까지 DB 커넥션을 점유하지 않도록 차단하고, 조회 전용 메서드는 `@Transactional(readOnly = true)`로 분리.

---

## 5. 로컬 실행 · 테스트 · 5분 시연 절차

### 1) 사전 품질 검증 (자동화 테스트 & 빌드)
프로젝트 루트(`C:\coding-test\factoryflow`)에서 실행합니다.

```powershell
# 백엔드 단위·슬라이스·보안·통합 테스트 전체 실행 (20개 스위트 / 64개 테스트)
.\gradlew.bat test --console=plain

# 프론트엔드 프로덕션 빌드 검증 (70개 모듈, 에러 0 확인)
npm --prefix frontend run build
```

### 2) 로컬 서버 실행 (터미널 2개)
MySQL 8.0 실행 및 환경변수(`DB_USERNAME`, `DB_PASSWORD`) 설정 상태에서 아래 순서대로 실행합니다.

```powershell
# [터미널 1] Spring Boot 백엔드 (http://localhost:8080)
# (IntelliJ에서 FactoryflowApplication을 직접 실행해도 동일)
.\gradlew.bat bootRun

# [터미널 2] React(Vite) 프론트엔드 (http://localhost:5173)
npm --prefix frontend run dev
```
- 확인: `http://localhost:8080/api/health` → `"status": "UP"`, `http://localhost:5173` → 사이드바 하단 초록불.
- *(최초 1회 샘플 데이터 적재가 필요한 경우)*:
  ```powershell
  Get-Content docs/sample-data.sql -Raw -Encoding UTF8 | mysql -u factoryflow_user -p --default-character-set=utf8mb4 factoryflow
  ```

### 3) 핵심 기능 5분 시연 시나리오
1. **실시간 관제 대시보드 (`/`, 1분)**
   - 집계 기준일을 **`2026-11-27`**로 선택 → 이상 징후 배너(일시정지 2건 · 안전재고 미만 3건) 및 사이드바 빨간/주황 알림 배지 확인.
   - **최근 7일 생산 추이 차트**의 막대(`11/25`, `11/26`, `11/27`)를 클릭해 상단 KPI 4종이 즉시 전환되는 동작 시연.
   - 우측 상단 **`현장 터치 모드`** ON/OFF 시연.
2. **BOM 기반 생산실적 등록 & 원재료 부족 롤백 (`/production`, 2분 — 핵심 하이라이트)**
   - **정상 연동**: `WO-DEMO-003` (`FG-BOX-S01`) → `[실적 등록]` → 양품 `10`, 불량 `1` 입력 → 하단 **BOM 원재료 예상 소모량 미리보기** 확인 → 모달 확인 후 등록 → 일자별 실적 이력 자동 반영 확인.
   - **부족 차단**: `WO-DEMO-004` (`FG-BOX-CLD`, 잉크 현재고 `18 KG`) → 양품 `50` 입력 → 빨간 **`원재료 재고 부족`** 경고 확인 → 등록 시도 시 서버 예외로 전체 롤백(음수 재고 차단) 증명.
3. **작업지시 일시정지 & 재개 (`/production`, 1분)**
   - 진행 중 작업 `[일시정지]` → 원터치 5종 사유 칩 선택 → 정지 사유·시각 강조 및 `[실적 등록]` 버튼 자동 숨김 확인 → `[작업 재개]` 모달로 복귀.
4. **재고 입출고 · 출고 경고 · 수불 이력 & CSV (`/inventories`, 1분)**
   - 안전재고 미만 3건 상단 강조 확인 → `[출고 (-)]` 시 **안전재고 미만 진입 사전 경고 모달** 시연.
   - 수불 이력에서 방금 자동 기록된 `PRODUCTION_OUT` / `PRODUCTION_IN` 확인 → 기간/검색 필터 후 **`[CSV 다운로드]`**로 Excel 한글 정상 출력 확인.

---

## 6. 대상별 설명 가이드 (실무자 · 비전공자 · 전공자/면접관)

### 1) 30초 엘리베이터 피치 (누구에게나 통하는 핵심 요약)
> "FactoryFlow는 엑셀과 종이로 관리하던 **소규모 골판지 상자 공장의 생산과 재고를 하나로 통합한 웹 기반 Mini MES**입니다. 작업자가 상자 생산 수량만 입력하면 **BOM 기준으로 원재료가 자동 차감되고 완제품이 자동 증가**하며, 자재가 부족하거나 작업이 일시정지되면 **시스템이 먼저 오류를 막아 주고 대시보드에 실시간 경고를 띄워 줍니다.**"

### 2) 공장 현장 사용자(실무자)에게 안내하는 6개 화면 업무 순서
1. **기초 등록 (최초 1회)**: `품목 관리(/items)`에서 원단·잉크·상자 등록 → `거래처 관리(/partners)` 등록 → `BOM 관리(/boms)`에서 "상자 1개에 원단 몇 장 필요" 연결
2. **자재 입고**: `재고 · 입출고(/inventories)` → `입고(+)` 탭에서 매입한 원단·접착제 입고 처리
3. **작업 지시 & 실적 입력**: `작업지시 · 실적(/production)`에서 오늘 만들 상자 지시 발행 → 작업 후 양품·불량 수량만 입력 (재고 자동 계산)
4. **이상 상황 대응**: 기계 점검·원단 부족 시 `[일시정지]`로 사유 기록 → 해결 후 `[작업 재개]`
5. **모니터링 & 보고서**: `대시보드(/)`에서 금일 생산량·불량률·부족 자재 수시 확인 → 필요 시 `[CSV 다운로드]`로 엑셀 보고서 추출

### 3) 비전공자 (일반인 · 현업 · HR) 예상 질문 & 모범 답변
- **Q. 엑셀로도 되는데 왜 굳이 웹으로 만들었나요?**
  > "엑셀은 상자를 만들고 원단 빼는 걸 사람이 깜빡하거나, 여러 명이 동시에 고치다 숫자가 꼬이기 쉽습니다. FactoryFlow는 생산 수량만 한 번 넣으면 원재료 차감·완제품 증가·이력 기록을 자동으로 묶어 처리하고, 재고가 모자라면 저장 자체를 막아 실수를 원천 차단합니다."
- **Q. 개발하면서 가장 신경 쓴 부분은 무엇인가요?**
  > "화면을 예쁘게 만드는 것보다 **'재고 숫자가 절대 틀리지 않게 만드는 것'**과 **'장갑 낀 현장 작업자도 누르기 쉽게 만드는 것'**에 집중했습니다. 불량품도 원재료는 소모되지만 완제품 재고에는 포함하지 않는 실제 제조 규칙을 반영했고, 현장 터치 모드와 확인 모달을 넣어 오조작을 줄였습니다."

### 4) 전공자 · 개발자 (기술 면접관) 예상 질문 & 모범 답변
- **Q. 단순 CRUD 대비 핵심 기술 난관과 해결 방법은?**
  > "`ProductionService`에서 생산실적 1건 등록 시 BOM 소요량 계산 → 다수 원재료 차감 + `PRODUCTION_OUT` 기록 → 완제품 증가 + `PRODUCTION_IN` 기록 → 목표 달성 시 자동 `COMPLETED` 전환을 **단일 `@Transactional`**로 원자화했습니다. 또한 `Inventory`·`WorkOrder`에 **`@Version` 낙관적 락**과 409 에러 핸들링을 적용해 동시 수정 시 Lost Update를 방지했습니다."
- **Q. 실제 겪은 트러블슈팅 사례를 하나만 말해 주세요.**
  > "`WorkOrderStatus`에 `PAUSED` 상태를 추가했을 때 MySQL에서 `Data truncated for column 'status'` 오류가 발생했습니다. Hibernate가 `@Enumerated(EnumType.STRING)`을 MySQL `ENUM`으로 생성해 `ddl-auto=update`가 새 값을 확장하지 못한 것이 원인이었습니다. `columnDefinition = "varchar(30)"` 명시와 비파괴 `ALTER TABLE` 마이그레이션으로 향후 상태 확장에도 안전하게 해결했습니다."
- **Q. 인증(Spring Security)을 세션 쿠키 대신 Stateless JWT로 구현한 이유와, 서버 페이징(`Pageable`)을 아직 안 넣은 이유는?**
  > "프론트엔드와 백엔드가 분리 배포되는 클라우드 환경에서 **서드파티 쿠키 차단(Cross-Site)과 무료 서버 절전 시 인메모리 세션 초기화 문제**를 피하기 위해 Java 표준 `HmacSHA256` + Spring Security 7 기반 Stateless JWT와 `ADMIN`/`WORKER` RBAC을 직접 구현했습니다. 서버 페이징은 소규모 공장 초기 데이터 규모에서 일자별 접이식 그룹핑·즉시 소계·CSV 추출 UX가 유리해 클라이언트 필터링을 유지했으며, 수만 건 이상 누적 시 `PageResponse<T>` + `@PageableDefault` 서버 쿼리로 전환할 수 있게 계층을 분리해 두었습니다."
- **Q. 프론트엔드에서 외부 UI/차트/HTTP 라이브러리를 안 쓴 이유는?**
  > "블랙박스 의존성 없이 HTTP 통신(`fetch`), CSS 반응형·테마 변수, 막대 차트 비율 계산, UTF-8 BOM CSV 인코딩 원리를 직접 이해하고 제어하기 위해서입니다. 그 결과 React와 Router 단 2개 의존성만으로 경량 번들(`gzip ~105 KB`)을 유지했습니다."

---

## 7. 완성 현황 & 추후 v2.0 확장 로드맵

### 1) 완성 검증 체크리스트 (`v1.1` 실배포 완료 기준)
- [x] **백엔드 자동화 테스트**: `.\gradlew.bat test` 기준 **20개 스위트 / 64개 테스트 전부 통과** (실패 0, 스킵 0)
- [x] **보안 및 인증(RBAC)**: Spring Security 7 + BCrypt + Stateless HMAC-SHA256 JWT (`ADMIN` / `WORKER` 권한 분리, 401/403 공통 JSON 응답)
- [x] **영구 무료 클라우드 실배포**: Render Static Site(`https://factoryflow-web.onrender.com`) + Render Free Docker(512MB JVM 최적화) + TiDB Cloud Starter 실배포 및 E2E 통과
- [x] **CI 자동화**: GitHub Actions(`.github/workflows/ci.yml`)로 푸시/PR마다 MySQL 8.0 기반 64개 테스트 + 프론트엔드 프로덕션 빌드 자동 검증
- [x] **프론트엔드 모듈화 & 문서화**: 6개 모듈 CSS · 7개 분리 컴포넌트 · `README.md`(Live Demo + 스크린샷 3종) · `deployment-guide.md` · 본 `final-guide.md` 완성

### 2) 향후 v2.0 확장 후보 (실제 공장 투입 시 점진 도입)
| 우선순위 | 확장 기능 | 도입 시점 및 구현 방향 |
| :---: |---|---|
| 1 | **트랙 B 24시간 무중단 인프라 이전** | 콜드 스타트 0초 실사용이 필요할 때 `Oracle Cloud Always Free` ARM VM + Docker Compose + 네이티브 MySQL 8.0으로 환경변수만 교체 이전 |
| 2 | **관리자용 사용자 계정 관리 화면** | 공장 인원 변동이 생길 때 작업자 계정 추가·비밀번호 변경·비활성화 API/UI 확장 |
| 3 | **서버 페이징 (`Pageable` + `PageResponse<T>`)** | 이력 데이터가 수만 건 이상 누적될 때 기간/검색 조건을 DB 쿼리로 이전하고 `PaginationBar` 추가 |
| 4 | **작업지시 수정 & 실적 취소(역분개)** | 현장 오입력 사후 수정 요구가 생길 때 `WAITING` 지시 `PUT` 수정 및 원재료 복구/완제품 차감 역분개 트랜잭션 구현 |
| 5 | **낙관적 락 동시성 통합 테스트** | 두 트랜잭션 동시 충돌 시 실제 `409 Conflict` 응답을 검증하는 멀티스레드 통합 테스트 추가 |
