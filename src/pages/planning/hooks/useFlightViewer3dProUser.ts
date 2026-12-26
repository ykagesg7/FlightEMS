import { useAuth } from '../../../hooks/useAuth';
import { isAdminUser } from '../../../utils/isAdminUser';

/**
 * Pro entitlement for Google Photorealistic 3D tiles.
 * Pop-out and in-page viewer must share this hook so auth persists via zustand.
 * Production: admin roll only (case-insensitive); not tied to learning rank.
 */
export function useFlightViewer3dProUser(): boolean {
  const { profile } = useAuth();
  return isAdminUser(profile);
}
