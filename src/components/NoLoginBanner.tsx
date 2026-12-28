export function NoLoginBanner() {
  return (
    <section className="no-login-section" aria-label="No account login required">
      <div className="container">
        <div className="no-login-card">
          <div className="no-login-icon" aria-hidden="true">
            🔒
          </div>
          <div className="no-login-copy">
            <span className="no-login-badge">Zero login required</span>
            <h2>No TikTok, Roblox, or app account login. Ever.</h2>
            <p>
              You never enter a password or authorize an account. Just type your public TikTok{" "}
              <code>@username</code>, click <strong>Connect</strong>, and viewers can start queuing games
              with <code>!play</code> right away.
            </p>
          </div>
          <ul className="no-login-checks">
            <li>
              <span className="check" aria-hidden="true">
                ✓
              </span>
              No TikTok login or OAuth
            </li>
            <li>
              <span className="check" aria-hidden="true">
                ✓
              </span>
              No Roblox login needed
            </li>
            <li>
              <span className="check" aria-hidden="true">
                ✓
              </span>
              100% local on your PC
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
