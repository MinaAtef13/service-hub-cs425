import { redirect } from 'next/navigation';

// Old demo route, kept for existing links; the pages now live under /tasks.
export default function OldRoute() {
  redirect('/tasks/stats');
}
