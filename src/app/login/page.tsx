import { redirect } from 'next/navigation';

export default function LoginPage() {
  // This page is no longer used, but will redirect to the dashboard
  // if a user happens to land on it.
  redirect('/dashboard');
}
