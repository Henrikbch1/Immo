import type { Nachricht } from '@immo/sim-core';
import { CircleAlert, CircleCheck, CircleX, type LucideIcon, Mail, MailOpen } from 'lucide-react';

export function statusIcon(n: Nachricht, neu = !n.gelesen): { Icon: LucideIcon; farbe: string } {
  switch (n.status) {
    case 'OFFEN':
      return { Icon: CircleAlert, farbe: 'text-warning' };
    case 'ENTSCHIEDEN':
      return { Icon: CircleCheck, farbe: 'text-positive' };
    case 'VERFALLEN':
      return { Icon: CircleX, farbe: 'text-critical' };
    case 'INFO':
      return neu ? { Icon: Mail, farbe: 'text-info' } : { Icon: MailOpen, farbe: 'text-subtle' };
  }
}
