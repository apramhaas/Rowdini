import LICENSE from '../../LICENSE?raw';
import { APP_AUTHOR, APP_NAME, HELP_URL, REPO_URL, THIRD_PARTY_ID } from '../app';
import { language, tr } from '../i18n';
import { APP_COMMIT, APP_VERSION } from '../version';
import { Dialog } from './Dialogs';

/** Shows the address itself, so that it can be read and copied on a computer without internet access. */
const Address = ({ url }: { url: string }) => <a href={url} target="_blank" rel="noopener">{url}</a>;

export function AboutDialog({ onClose }: { onClose: () => void }) {
  // Only builds contain it, see `vite.config.ts`.
  const thirdParty = document.getElementById(THIRD_PARTY_ID)?.textContent?.trim();
  return (
    <Dialog title={tr('Über {name}', { name: APP_NAME })} onClose={onClose}>
      <dl className="about">
        <dt>{tr('Version')}</dt>
        <dd>{APP_VERSION}{APP_COMMIT && ` (${APP_COMMIT})`}</dd>
        <dt>{tr('Autor')}</dt>
        <dd>{APP_AUTHOR}</dd>
        <dt>{tr('Lizenz')}</dt>
        <dd>MIT</dd>
        <dt>{tr('GitHub-Repository')}</dt>
        <dd><Address url={REPO_URL} /></dd>
        <dt>{tr('Onlinehilfe')}</dt>
        <dd><Address url={HELP_URL[language()]} /></dd>
      </dl>
      <details>
        <summary>{tr('Lizenztext')}</summary>
        <pre className="license" tabIndex={0}>{LICENSE.trim()}</pre>
      </details>
      {thirdParty && (
        <details>
          <summary>{tr('Lizenzen der enthaltenen Bibliotheken')}</summary>
          <pre className="license" tabIndex={0}>{thirdParty}</pre>
        </details>
      )}
      <div className="actions">
        <button type="button" onClick={onClose}>{tr('Schließen')}</button>
      </div>
    </Dialog>
  );
}
