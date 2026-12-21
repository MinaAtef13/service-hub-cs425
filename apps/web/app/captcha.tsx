'use client';

import { useCallback, useEffect, useState } from 'react';
import { apiFetch } from '../lib/api';

export type CaptchaValue = { captchaId: string; captchaAnswer: string };

/** Loads a challenge and reports the answer. Change `round` to get a new one: each works only once. */
export default function Captcha({ round, onChange }: { round: number; onChange: (value: CaptchaValue) => void }) {
  const [challenge, setChallenge] = useState({ captchaId: '', question: 'Loading...' });
  const [answer, setAnswer] = useState('');

  const load = useCallback(async () => {
    setAnswer('');
    setChallenge(await apiFetch<{ captchaId: string; question: string }>('/auth/captcha'));
  }, []);
  useEffect(() => {
    load().catch(() => setChallenge({ captchaId: '', question: 'CAPTCHA could not be loaded' }));
  }, [load, round]);

  return (
    <label>
      <span data-testid="captcha-question">{challenge.question}</span>
      <input data-testid="captcha" placeholder="CAPTCHA answer" value={answer} required
        onChange={(e) => { setAnswer(e.target.value); onChange({ captchaId: challenge.captchaId, captchaAnswer: e.target.value }); }} />
    </label>
  );
}
