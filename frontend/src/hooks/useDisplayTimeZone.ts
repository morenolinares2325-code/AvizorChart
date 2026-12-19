"use client";

import { useEffect, useState } from "react";
import {
  DEFAULT_USER_TIMEZONE,
  PRIVATE_PROFILE_CHANGED_EVENT,
  PRIVATE_PROFILE_STORAGE_KEY,
  readUserTimezone,
} from "@/lib/userPrivateProfile";

export function useDisplayTimeZone(): string {
  const [timeZone, setTimeZone] = useState(DEFAULT_USER_TIMEZONE);

  useEffect(() => {
    setTimeZone(readUserTimezone());

    function sync() {
      setTimeZone(readUserTimezone());
    }

    window.addEventListener(PRIVATE_PROFILE_CHANGED_EVENT, sync);
    window.addEventListener("storage", (event) => {
      if (event.key === PRIVATE_PROFILE_STORAGE_KEY || event.key === null) {
        sync();
      }
    });

    return () => {
      window.removeEventListener(PRIVATE_PROFILE_CHANGED_EVENT, sync);
    };
  }, []);

  return timeZone;
}
