'use client';

import Link from 'next/link';
import { isStaff } from '../lib/api';
import { useSession } from './use-session';

/** Shown to administrators and content managers only. The services check the role of every request. */
export default function AdminLink() {
  return isStaff(useSession().role) ? <Link href="/admin">Admin</Link> : null;
}
