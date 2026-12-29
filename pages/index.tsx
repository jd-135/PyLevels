import dynamic from 'next/dynamic';
const Application = dynamic(() => import('../src/App.jsx'), { ssr: false });
export default function Home() { return <Application />; }
