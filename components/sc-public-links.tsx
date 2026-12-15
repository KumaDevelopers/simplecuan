import { publicPages } from '../lib/public-pages';

export default function PublicLinks({ current }: { current?: string }) {
 return <div className="sc-public-links" style={{marginTop:24}} aria-label="Jelajahi SimpleCuan Indonesia">
   <b>Jelajahi SimpleCuan Indonesia</b>
   <div style={{display:'flex', flexWrap:'wrap', gap:'12px 24px', marginTop:12}}>
    <a href="/" style={{textDecoration:'underline',textUnderlineOffset:3}}>Beranda</a>
    {publicPages.filter(page => page.path !== current).map(page => <a href={page.path} key={page.key} style={{textDecoration:'underline',textUnderlineOffset:3}}>{page.title}</a>)}
    {current !== '/paket' && <a href="/paket" style={{textDecoration:'underline',textUnderlineOffset:3}}>Paket Member</a>}
   </div>
 </div>;
}
