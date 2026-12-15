import './geoLoading.css';
export function GeoLoadingSpinner({busy}){return busy?<span className="geo-loading-spinner" aria-hidden="true"/>:null;}
export function GeoGameLoading({label='게임 준비 중…'}){return <div className="geo-game-loading" role="status"><span>{label}</span><progress aria-label={label}/></div>;}
