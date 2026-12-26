import type { PermissionId } from '@/features/permissions/usePermissions';
import { BatteryIcon, BellIcon, BookIcon, ClockIcon, MoonIcon, PhoneIcon } from '@/ui/components/Icons';
import { colors } from '@/ui/theme';

export function PermissionIcon({ id }: { id: PermissionId }) {
  const Icon = { battery: BatteryIcon, notifications: BellIcon, exact: ClockIcon, overlay: BookIcon, live: PhoneIcon, dnd: MoonIcon, alarms: ClockIcon, activities: PhoneIcon }[id];
  return <Icon size={20} color={colors.gold} />;
}
