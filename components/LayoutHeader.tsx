import { useWindowDimensions } from 'react-native';
import { DesktopNav } from '@/components/DesktopNav';
import { TopBar } from '@/components/ScreenHeader';

/** Viewport width (px) at which the header switches from the mobile fixed bar to the desktop navbar. */
export const DESKTOP_NAV_BREAKPOINT = 1024;

export function useIsDesktopLayout(): boolean {
  const { width } = useWindowDimensions();
  return width >= DESKTOP_NAV_BREAKPOINT;
}

/**
 * Fixed header rendered once by the root layout above the navigator.
 * Below the breakpoint it is the mobile TopBar (safe-area aware); from
 * 1024px it is the Cream-style desktop navbar.
 */
export function LayoutHeader() {
  const isDesktop = useIsDesktopLayout();
  return isDesktop ? <DesktopNav /> : <TopBar />;
}
