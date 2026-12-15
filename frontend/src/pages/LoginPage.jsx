import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { healthApi } from '../api/endpoints';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const ENABLE_DEMO_LOGIN = import.meta.env.VITE_ENABLE_DEMO_LOGIN === 'true' || import.meta.env.DEV;

export default function LoginPage() {
  const { isAuthenticated, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const fromPath = location.state?.from || '/';

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const [serverState, setServerState] = useState('checking');
  const [wakingNotice, setWakingNotice] = useState(false);

  // 로그인 화면 진입 시 무료 클라우드 백엔드(Render) 사전 워밍업 및 콜드 스타트 안내
  useEffect(() => {
    let active = true;
    const timer = window.setTimeout(() => {
      if (active) setWakingNotice(true);
    }, 4000);

    healthApi
      .check()
      .then(() => {
        if (active) {
          setServerState('up');
          setWakingNotice(false);
        }
      })
      .catch(() => {
        if (active) {
          setServerState('down');
        }
      })
      .finally(() => {
        window.clearTimeout(timer);
      });

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, []);

  if (isAuthenticated) {
    return <Navigate to={fromPath} replace />;
  }

  async function submitCredentials(targetUsername, targetPassword) {
    setErrorMessage('');
    setSubmitting(true);
    const slowTimer = window.setTimeout(() => setWakingNotice(true), 4000);

    try {
      const data = await login(targetUsername, targetPassword);
      setWakingNotice(false);
      toast.success(`${data.user.displayName} (${data.user.roleDescription})님, 환영합니다.`);
      navigate(fromPath, { replace: true });
    } catch (err) {
      setErrorMessage(err.message);
    } finally {
      window.clearTimeout(slowTimer);
      setSubmitting(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    submitCredentials(username, password);
  }

  function fillDemoAccount(demoId, demoPw) {
    setUsername(demoId);
    setPassword(demoPw);
    setErrorMessage('');
  }

  return (
    <div className="auth-shell">
      <div className="auth-card">
        <div className="auth-brand">
          <h1 className="auth-brand-title">FactoryFlow</h1>
          <p className="auth-brand-sub">골판지 상자 제조 Mini MES 로그인</p>
        </div>

        <div className={`auth-server-pill ${serverState}`}>
          <span className={`health-dot ${serverState === 'up' ? 'up' : 'down'}`} />
          {serverState === 'up'
            ? 'API 서버 연결 정상'
            : serverState === 'checking'
            ? 'API 서버 연결 확인 중...'
            : 'API 서버 응답 대기 중 (잠시 후 다시 시도해 주세요)'}
        </div>

        {wakingNotice && (
          <div className="cold-start-banner" role="status">
            <strong>무료 클라우드 서버가 절전 상태에서 깨어나는 중입니다.</strong>
            <span>최초 접속 시 최대 40~60초 정도 소요될 수 있으며, 완료되면 즉시 로그인됩니다.</span>
          </div>
        )}

        {errorMessage && (
          <div className="auth-error-box" role="alert">
            {errorMessage}
          </div>
        )}

        <form className="auth-form" onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="login-username">아이디</label>
            <input
              id="login-username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="아이디 입력 (예: admin)"
              required
            />
          </div>

          <div className="field">
            <label htmlFor="login-password">비밀번호</label>
            <input
              id="login-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="비밀번호 입력"
              required
            />
          </div>

          <button type="submit" className="btn btn-primary auth-submit-btn" disabled={submitting}>
            {submitting ? '로그인 처리 중...' : '로그인'}
          </button>
        </form>

        {ENABLE_DEMO_LOGIN && (
          <div className="demo-login-box">
            <div className="demo-login-title">포트폴리오 체험용 계정 (원클릭 입력)</div>
            <div className="demo-login-grid">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={submitting}
                onClick={() => fillDemoAccount('admin', 'admin1234')}
              >
                관리자 (admin) — 전체 권한
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={submitting}
                onClick={() => fillDemoAccount('worker', 'worker1234')}
              >
                작업자 (worker) — 현장 실적·입출고
              </button>
            </div>
            <p className="demo-login-hint">
              버튼 클릭 후 <strong>로그인</strong>을 누르시면 역할별 화면 권한 차이를 바로 체험할 수 있습니다.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
