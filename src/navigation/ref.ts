import { createNavigationContainerRef } from '@react-navigation/native';
import type { RoomAvail } from '../lib/matching';

export type RootParams = {
  Onboarding: undefined;
  VerifyEmail: undefined;
  Welcome: { editing?: boolean } | undefined;
  Home: undefined;
  SearchForm: undefined;
  InviteFriends: undefined;
  Loading: undefined;
  Options: undefined;
  Compare: { ids: string[] };
  RoomDetail: { optionId: string };
  RequestSent: undefined;
  Booking: { holdId: string };
  VisitSlot: { holdId: string };
  MoveIn: { holdId: string };
  RequestFailed: { message: string };
  Empty: undefined;
  Holds: undefined;
  Review: { holdId: string };
  Profile: undefined;
  Settings: undefined;
  OwnerRequests: undefined;
  OwnerRooms: undefined;
  OwnerHostel: { hostelId?: string } | undefined;
  OwnerRoomEdit: { room?: RoomAvail; hostelId: string };
};

export const navRef = createNavigationContainerRef<RootParams>();

// The first screen after login depends on the account type; App.tsx sets this.
let homeRoute: keyof RootParams = 'Home';
export const setHomeRoute = (r: keyof RootParams) => {
  homeRoute = r;
};

export function goHome() {
  if (navRef.isReady()) navRef.reset({ index: 0, routes: [{ name: homeRoute } as never] });
}
