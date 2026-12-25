import {
  Github,
  Globe,
  Instagram,
  Linkedin,
  Mail,
  Palette,
  ArrowUpRight,
} from 'lucide-react';
import type { SocialLink } from '../types';

export function SocialPlatformIcon({
  platform,
  className = 'h-4 w-4',
}: {
  platform: SocialLink['platform'];
  className?: string;
}) {
  switch (platform) {
    case 'github':
      return <Github className={className} />;
    case 'linkedin':
      return <Linkedin className={className} />;
    case 'instagram':
      return <Instagram className={className} />;
    case 'dribbble':
      return <Palette className={className} />;
    case 'mail':
      return <Mail className={className} />;
    case 'x':
      return <ArrowUpRight className={className} />;
    case 'globe':
    default:
      return <Globe className={className} />;
  }
}
