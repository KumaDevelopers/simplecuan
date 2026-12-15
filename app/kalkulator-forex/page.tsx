import PublicFeature from '../../components/sc-public-feature';
import { featureMetadata } from '../../lib/public-page-seo';
export const metadata = featureMetadata('kalkulator');
export default function Page() { return <PublicFeature pageKey="kalkulator"/>; }
