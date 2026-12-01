import { createContext, useContext } from "react";

export type TourControls = {
  /** The guided tour is running, over the demo workspace. */
  touring: boolean;
  /** Start the guided tour. */
  start: () => void;
  /** The current tour step points into the sidebar, so the drawer should be open. */
  railWanted: boolean;
};

export const TourContext = createContext<TourControls>({
  touring: false,
  start: () => {},
  railWanted: false,
});

export function useTour(): TourControls {
  return useContext(TourContext);
}
