import React from 'react';

const PATHS = {
  marketIntelligence: <><path d="M5 27V18M12 27V11M19 27V15M26 27V6" /><path d="M4 28h24" /></>,
  opportunityDiscovery: <><circle cx="7" cy="9" r="3" /><circle cx="24" cy="7" r="3" /><circle cx="20" cy="24" r="4" /><path d="m10 10 7 11M10 8l11-1M23 10l-2 10" /></>,
  portfolioVisibility: <><circle cx="16" cy="16" r="11" /><path d="M16 5v11h11" /></>,
  controlledExecution: <><path d="M5 16h19M18 10l6 6-6 6" /><path d="M27 7v18" /></>,
  securityAccess: <><path d="M16 4 27 8v8c0 7-4.7 11-11 13C9.7 27 5 23 5 16V8Z" /><path d="m11 16 3 3 7-7" /></>,
};

export default function CapabilityIcon({ id }) {
  return <svg className="vx-capability-icon" viewBox="0 0 32 32" aria-hidden="true">{PATHS[id]}</svg>;
}
