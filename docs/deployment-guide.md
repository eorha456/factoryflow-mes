# FactoryFlow 영구 무료 클라우드 배포 가이드 (트랙 A & 추후 트랙 B)

이 문서는 **로컬에 Docker를 설치하지 않고도**, 신용카드 등록 없이 **2곳만의 영구 무료 클라우드 조합(`Render [프론트+백엔드] + TiDB Cloud Starter [MySQL DB]`)**에 FactoryFlow Mini MES를 안전하게 실배포하는 절차를 정리합니다.

> **2026년 12월 기준 변경 반영**: 기존 Aiven 무료 MySQL 티어가 종료(2026-11 신규 중단 / 2026-12-21 완전 삭제)됨에 따라, MySQL 8.0 프로토콜을 완벽 호환하고 카드 없이 5GB 영구 무료를 제공하는 **TiDB Cloud Starter**를 표준 DB로 사용합니다.

---

## 1. 트랙 A 배포 아키텍처 (2곳 조합 · 카드 불필요 영구 무료)

```text
[사용자 브라우저 / 현장 태블릿]
        │  HTTPS (Authorization: Bearer <JWT>)
        ▼
[Render Static Site (React 19 + Vite SPA)]  <-- frontend/ 폴더, 영구 무료·절전 없음·750시간 미차감
        │  REST API (/api/**)  (VITE_API_BASE_URL)
        ▼
[Render Free Web Service (Spring Boot 4.2 / Java 25)]  <-- 루트 Dockerfile (512MB RAM 최적화)
        │  JDBC + SSL (sslMode=VERIFY_IDENTITY)
        ▼
[TiDB Cloud Starter (MySQL 8.0 호환)]  <-- 5GB 영구 무료, 카드 불필요, 최대 5개 무료 클러스터
```
*(참고: 프론트엔드는 원할 경우 Cloudflare Pages 또는 Vercel Hobby로도 코드 수정 없이 교체 배포할 수 있습니다.)*

### 멀티 프로젝트 동시 운영 주의사항 (예: FactoryFlow + 캠퍼스리마켓)
- **Render Free (월 750시간 워크스페이스 공유)**: 절전(15분 미사용) 중에는 시간을 소모하지 않습니다. 단, **UptimeRobot 같은 24시간 핑(Keep-alive) 봇을 2개 서비스에 걸면 약 15일 만에 750시간이 소진되어 모든 서비스가 월말까지 정지**되므로 자연 절전 + 콜드 스타트 안내 UX를 유지하세요.
- **Render 로컬 디스크 휘발성**: 컨테이너 재기동 시 로컬 파일이 초기화되므로 완전한 Stateless(JWT 인증 + 외부 DB/스토리지) 구조를 유지합니다.
- **TiDB Cloud Starter**: 계정당 최대 5개 무료 클러스터를 제공하므로 프로젝트별 독립 클러스터로 격리할 수 있습니다. *(PostgreSQL 기반 타 프로젝트는 30일 만료되는 Render Postgres 대신 Neon/Supabase 무료 티어 사용 권장)*

---

## 2. 사전 준비: GitHub 최신 코드 푸시

1. 민감 정보(`application-local.properties`, `.env`)가 포함되지 않았는지 확인합니다.
   ```powershell
   git status
   ```
2. 원격 저장소(`origin/main`)로 푸시합니다.
   ```powershell
   git push origin main
   ```

---

## 3. 1단계: 영구 무료 DB 생성 (TiDB Cloud Starter)

1. [TiDB Cloud](https://tidbcloud.com/) 가입(GitHub/Google 계정, **카드 불필요**) 후 **Starter** 플랜으로 클러스터를 생성합니다. (추천 리전: `ap-northeast-1` Tokyo 또는 `ap-southeast-1` Singapore)
2. 클러스터 생성 완료 후 **Connect → Connect with Java (JDBC)** 메뉴에서 비밀번호를 발급하고, SQL Editor(또는 MySQL 클라이언트)에서 DB를 생성합니다.
   ```sql
   CREATE DATABASE IF NOT EXISTS factoryflow CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
3. 아래 3가지 접속 정보를 복사해 둡니다.

| 항목 | 설명 | 예시 |
| --- | --- | --- |
| `DB_URL` | TiDB Cloud JDBC URL (포트 `4000`, SSL 필수) | `jdbc:mysql://<HOST>.prod.aws.tidbcloud.com:4000/factoryflow?serverTimezone=Asia/Seoul&characterEncoding=UTF-8&sslMode=VERIFY_IDENTITY` |
| `DB_USERNAME` | TiDB Cloud 발급 사용자명 (`<prefix>.root`) | `2abcXYZ.root` |
| `DB_PASSWORD` | 발급한 비밀번호 | `<강력한 비밀번호>` |

---

## 4. 2단계: 백엔드 배포 (Render Free Web Service)

프로젝트 루트의 `Dockerfile`은 **Java 25 멀티 스테이지 빌드**, **한국 표준시(`Asia/Seoul`)**, 그리고 **512MB RAM OOM 방지 JVM 튜닝(`-XX:MaxRAMPercentage=55.0 -XX:+UseSerialGC`)**이 이미 적용되어 있습니다.

### 서비스 생성 설정
- **New + → Web Service** → GitHub 저장소 `eorha456-bot/factoryflow-mes` 연결
- **Branch**: `main`
- **Root Directory**: `.` (비워 두거나 루트 그대로)
- **Language / Runtime**: `Docker` (루트 `Dockerfile` 자동 감지)
- **Instance Type**: `Free` (512MB RAM, 0.1 CPU)
- **Health Check Path**: `/api/health`

### 필수 환경변수 (Environment Variables)

| 변수명 | 필수 | 권장 값 / 예시 | 설명 |
| --- | :---: | --- | --- |
| `SPRING_PROFILES_ACTIVE` | O | `prod` | `application-prod.properties` 활성화 |
| `DB_URL` | O | `jdbc:mysql://...tidbcloud.com:4000/factoryflow?...` | 1단계에서 확보한 TiDB Cloud JDBC URL |
| `DB_USERNAME` | O | `<TiDB 사용자명>` | DB 계정 |
| `DB_PASSWORD` | O | `<TiDB 비밀번호>` | DB 비밀번호 |
| `JWT_SECRET` | O | **32자 이상의 무작위 영문/숫자 문자열** | HMAC-SHA256 JWT 서명키 (32바이트 미만 시 기동 차단) |
| `APP_ADMIN_PASSWORD` | O | 포트폴리오 체험용 `admin1234` 또는 강력한 비밀번호 | 초기 `admin` 계정 비밀번호 (BCrypt 암호화 저장) |
| `APP_WORKER_PASSWORD` | O | 포트폴리오 체험용 `worker1234` 또는 강력한 비밀번호 | 초기 `worker` 계정 비밀번호 (BCrypt 암호화 저장) |
| `CORS_ALLOWED_ORIGINS` | O | `https://factoryflow-web.onrender.com` | 3단계 프론트엔드 배포 완료 후 실제 URL로 갱신 |
| `JPA_DDL_AUTO` | 선택 | 최초 `update` → 테이블 생성 후 `validate` | 최초 기동 시 8개 테이블(`users` 포함) 자동 생성 |
| `DB_POOL_MAX_SIZE` | 선택 | `5` (기본값) | 무료 DB 커넥션 수 절약 |

> **참고**: `PORT` 환경변수는 Render가 자동 주입하며, `application.properties`의 `server.port=${PORT:8080}`이 이를 자동 인식합니다.

### 백엔드 기동 및 시연 데이터 적재
1. 배포 완료 후 `https://<백엔드-도메인>/api/health` 접속 → `"status": "UP"` 확인.
2. 기동 시 `users` 포함 8개 테이블과 `admin`/`worker` 계정이 자동 생성됩니다.
3. 시연용 샘플 데이터가 필요하면 TiDB Cloud **SQL Editor**에서 `USE factoryflow;` 실행 후 `docs/sample-data.sql` 내용을 붙여넣어 실행합니다.

---

## 5. 3단계: 프론트엔드 배포 (Render Static Site — 같은 Render 계정에서 영구 무료)

1. 같은 Render 대시보드에서 **New + → Static Site** → GitHub 저장소 `eorha456-bot/factoryflow-mes` 선택
2. 빌드 설정 입력:
   - **Name**: `factoryflow-web` (원하는 이름)
   - **Branch**: `main`
   - **Root Directory**: `frontend` *(반드시 `frontend` 입력)*
   - **Build Command**: `npm install && npm run build`
   - **Publish Directory**: `dist`
3. **Environment Variables** 등록:
   - `VITE_API_BASE_URL` = `https://<2단계 Render 백엔드 도메인>` *(끝에 `/` 제외)*
   - `VITE_ENABLE_DEMO_LOGIN` = `true` *(포트폴리오 체험 버튼 표시 / 실제 공장 실배포 시 `false`)*
4. **Deploy Static Site** 클릭 후, 배포된 서비스 좌측 메뉴 **Redirects/Rewrites**에서 SPA 새로고침(F5) 규칙 1줄을 추가합니다:
   - **Source**: `/*`
   - **Destination**: `/index.html`
   - **Action**: `Rewrite` *(Redirect가 아닌 **Rewrite** 선택!)*
5. 발급된 프론트엔드 URL(`https://factoryflow-web.onrender.com`)을 복사해 **2단계 Render 백엔드 환경변수 `CORS_ALLOWED_ORIGINS`**에 입력하고 백엔드를 재시작(Save Changes)합니다.

> **참고**: 프론트엔드에 `Vercel` 또는 `Cloudflare Pages`를 사용하고 싶은 경우에도 동일한 빌드 설정(`Root: frontend`, `Build: npm run build`, `Output: dist`)과 환경변수 2개만으로 바로 배포할 수 있습니다. (`frontend/vercel.json` 포함)

---

## 6. 배포 후 최종 점검 체크리스트

- [ ] `https://<백엔드-도메인>/api/health` → HTTP 200 & `"status": "UP"` 확인
- [ ] `https://<프론트-도메인>` 접속 시 `/login` 화면 이동 및 서버 연결 정상 표시 확인
- [ ] `admin` 로그인 → 품목/BOM/작업지시/재고 실사조정 및 `/production` 새로고침(F5) 404 없음 확인
- [ ] `worker` 로그인 → 기준정보 등록 폼·재고 실사조정 탭 숨김, 현장 실적 등록/입출고 정상 동작 확인
- [ ] (안정화 후) Render 환경변수 `JPA_DDL_AUTO=validate` 전환 권장

---

## 7. 부록: 추후 목표 — 트랙 B (Oracle Cloud Always Free 24시간 무중단 이전)

실제 공장 현장에 투입하거나 **콜드 스타트 0초·24시간 무중단** 운영이 필요해지면, 코드 수정 없이 아래 인프라로 그대로 이전할 수 있습니다.

- **인프라 구성**: Oracle Cloud Infrastructure(OCI) Always Free ARM VM (`최대 4 OCPU / 24GB RAM`) 1대
- **배치 방식**: VM 내부에 Docker Compose로 `FactoryFlow Spring Boot(동일 Dockerfile)` + `네이티브 MySQL 8.0` + `Caddy(자동 HTTPS 리버스 프록시)` 구성 (프론트엔드는 Vercel 유지 또는 Caddy 정적 서빙)
- **이전 시 변경할 것**: 코드 변경 **0줄** — `DB_URL`, `CORS_ALLOWED_ORIGINS`, `JWT_SECRET`, `APP_ADMIN_PASSWORD`, `APP_WORKER_PASSWORD`, `VITE_ENABLE_DEMO_LOGIN=false` 환경변수만 운영 값으로 교체하면 즉시 전환됩니다.
