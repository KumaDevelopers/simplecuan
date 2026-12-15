import PublicFeature from '../../components/sc-public-feature';
import { featureMetadata } from '../../lib/public-page-seo';
export const metadata = featureMetadata('privasi');
export default function Page() { return <PublicFeature pageKey="privasi"/>; }
