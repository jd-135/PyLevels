import type { AppProps } from 'next/app';
import Head from 'next/head';
import '../src/style.css';
export default function MyApp({ Component, pageProps }: AppProps) {
 return <><Head><title>PS Learning</title></Head><Component {...pageProps} /></>;
}
