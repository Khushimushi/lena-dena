import { useEffect, useState } from 'react';
import { fetchHealth } from '../api/health';
import { getErrorMessage } from '../api/axios';

export default function HomePage() {
  const [health, setHealth] = useState(null);
  const [error, setError] = useState('');

  // Ping the API once when the page mounts to prove frontend <-> backend <-> DB works.
  useEffect(() => {
    let ignore = false; // avoids setting state if the component unmounted first
    fetchHealth()
      .then((data) => !ignore && setHealth(data))
      .catch((err) => !ignore && setError(getErrorMessage(err)));
    return () => {
      ignore = true;
    };
  }, []);

  return (
    <section>
      <div className="hero">
        <h1>Rent what you need. Lend what you don&apos;t.</h1>
        <p>Cameras, tools, camping gear and more, from people near you.</p>
      </div>

      <div className="card status-card">
        <h2>System status</h2>
        {error && <p className="text-error">{error}</p>}
        {!error && !health && <p className="text-muted">Checking API...</p>}
        {health && (
          <ul>
            <li>
              API: <strong className="text-success">{health.status}</strong>
            </li>
            <li>
              Database:{' '}
              <strong className={health.database === 'connected' ? 'text-success' : 'text-error'}>
                {health.database}
              </strong>
            </li>
          </ul>
        )}
      </div>
    </section>
  );
}
