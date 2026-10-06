import { createBrowserRouter } from 'react-router';
import Welcome from './components/Welcome';
import FindSpot from './components/FindSpot';
import SpotAssigned from './components/SpotAssigned';
import Navigation from './components/Navigation';
import ActiveSession from './components/ActiveSession';
import ParkingFull from './components/ParkingFull';

export const router = createBrowserRouter([
  {
    path: '/',
    Component: Welcome,
  },
  {
    path: '/find-spot',
    Component: FindSpot,
  },
  {
    path: '/spot-assigned',
    Component: SpotAssigned,
  },
  {
    path: '/navigation',
    Component: Navigation,
  },
  {
    path: '/active-session',
    Component: ActiveSession,
  },
  {
    path: '/parking-full',
    Component: ParkingFull,
  },
]);
