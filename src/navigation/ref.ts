import { createNavigationContainerRef } from '@react-navigation/native';

export type RootParams = {
  Onboarding: undefined;
  VerifyEmail: undefined;
  Home: undefined;
  SearchForm: undefined;
  InviteFriends: undefined;
  Loading: undefined;
  Options: undefined;
  RoomDetail: { optionId: string };
  Booking: undefined;
  VisitSlot: { holdId: string };
  MoveIn: { holdId: string };
  RequestFailed: { message: string };
  Empty: undefined;
  Holds: undefined;
  Profile: undefined;
  Settings: undefined;
};

export const navRef = createNavigationContainerRef<RootParams>();

export function goHome() {
  if (navRef.isReady()) navRef.reset({ index: 0, routes: [{ name: 'Home' }] });
}

export function resetTo(name: keyof RootParams) {
  if (navRef.isReady()) navRef.reset({ index: 0, routes: [{ name } as never] });
}
