import { OBS_OVERLAY_URL } from "@/lib/site";
import { CopyButton } from "./CopyButton";
import { SectionHead } from "./SectionHead";

export function Setup() {
  return (
    <section id="setup" className="section section-alt">
      <div className="container">
        <SectionHead tag="OBS setup" title="Add the overlay to OBS or TikTok LIVE Studio">
          Takes about a minute once the app is running.
        </SectionHead>
        <div className="card-grid cols-3">
          <article className="card">
            <span className="step-num">01</span>
            <h3>Open RobloxPlaytest</h3>
            <p>
              Launch <strong>RobloxPlaytest</strong> from your Desktop or Start Menu. A guided Setup Wizard
              helps you choose standard or gift-bumped queue mode, and the app saves everything locally with
              automatic startup updates.
            </p>
          </article>
          <article className="card">
            <span className="step-num">02</span>
            <h3>Add a Browser Source</h3>
            <p>
              In OBS Studio or TikTok LIVE Studio, add a Browser Source with this URL and size it to your
              vertical canvas (for example <code>520 x 740</code>).
            </p>
            <div className="copy-box">
              <code>{OBS_OVERLAY_URL}</code>
              <CopyButton value={OBS_OVERLAY_URL} />
            </div>
          </article>
          <article className="card">
            <span className="step-num">03</span>
            <h3>Connect &amp; go live</h3>
            <p>
              Enter your TikTok <code>@username</code>, click <strong>Connect</strong>, and viewers can start
              queuing games with <code>!play</code>. No TikTok or account login required.
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}
