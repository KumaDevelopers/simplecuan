import type { ReactNode } from 'react';
import PublicHeader from './sc-public-header';
import PublicLinks from './sc-public-links';
import { Brand } from './sc-shared';
import { publicPage, type PublicPageKey } from '../lib/public-pages';
import { breadcrumbSchema } from '../lib/public-page-seo';
import { Calendar, FreeSignals, Predictions } from './sc-home';
import ForexCalculator from './sc-forex-calculator';

export default function PublicFeature({ pageKey }: { pageKey: PublicPageKey }) {
 const page = publicPage(pageKey);
 const tools: Partial<Record<PublicPageKey, ReactNode>> = {
   sinyal: <FreeSignals admin={false}/>, kalender: <Calendar/>,
   prediksi: <Predictions user={null}/>, kalkulator: <ForexCalculator/>,
 };
 return <div className="sc sc-public-feature">
  <PublicHeader page={pageKey}/>
  <script type="application/ld+json" dangerouslySetInnerHTML={{__html:JSON.stringify(breadcrumbSchema(pageKey)).replace(/</g,'\\u003c')}}/>
  <main className="wrap" style={{paddingTop:34, paddingBottom:28}}>
    <div aria-label="Breadcrumb" className="sc-feature-breadcrumb" style={{display:'flex',gap:8,flexWrap:'wrap',fontSize:13,color:'var(--muted)'}}><a href="/">Beranda</a><span aria-hidden="true">/</span><span aria-current="page">{page.title}</span></div>
    <h1 style={{fontSize:'clamp(32px, 5vw, 56px)',letterSpacing:'-.045em',lineHeight:1.12,margin:'22px 0 14px'}}>{page.title}</h1>
    <p style={{fontSize:17,maxWidth:840,color:'var(--muted)',lineHeight:1.65}}>{page.intro}</p>
    {tools[pageKey]}
    <section style={{paddingTop:24,paddingBottom:24,maxWidth:880}}>
      <h2 style={{fontSize:'clamp(22px, 3vw, 29px)',marginBottom:14}}>{page.infoTitle}</h2>
      {page.info.map(text => <p key={text} style={{marginBottom:12,lineHeight:1.75}}>{text}</p>)}
      {pageKey==='privasi' && <p><a href="https://wa.me/6281221922139?text=Halo%20Admin%20SimpleCuan%2C%20saya%20ingin%20bertanya%20tentang%20privasi%20data." target="_blank" rel="noopener noreferrer" style={{color:'var(--g)',textDecoration:'underline'}}>Hubungi admin SimpleCuan</a></p>}
    </section>
    {pageKey !== 'privasi' && <div className="sc-join"><div><h2>Jelajahi akses member</h2><p>Lihat fitur tambahan dan paket SimpleCuan.</p></div><a className="solid" href="/paket">Lihat paket member</a></div>}
  </main>
  <footer><div className="wrap"><Brand href="/"/><PublicLinks current={page.path}/></div></footer>
 </div>;
}
