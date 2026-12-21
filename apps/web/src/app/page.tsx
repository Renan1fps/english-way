import { redirect } from 'next/navigation';

// Until there is a landing page, the root leads to the app; without a session the proxy
// sends the visitor on to sign in.
export default function RootPage() {
  redirect('/app');
}
