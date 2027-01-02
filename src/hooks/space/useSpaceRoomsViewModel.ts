import { useState } from "react";
import { SPACE_SONGDO_BUILDINGS } from "@/apis/space";
import type { SpaceCampus } from "@/types/space";
import { toBlockerView } from "./blockerView";
import { useSpaceRoomsQuery } from "./useSpaceQueries";

/** 캠퍼스·건물을 골라 예약 가능한 공간을 찾는다. 송도캠퍼스만 건물을 고른다. */
export function useSpaceRoomsViewModel() {
  const [campus, setCampus] = useState<SpaceCampus>("songdo");
  const [building, setBuilding] = useState("");
  const query = useSpaceRoomsQuery(campus, building);

  return {
    campus,
    setCampus,
    buildings: campus === "songdo" ? SPACE_SONGDO_BUILDINGS : [],
    building,
    setBuilding,
    needsBuilding: campus === "songdo" && building === "",
    rooms: query.data ?? [],
    isLoading: query.isLoading,
    isEmpty: query.data?.length === 0,
    blocker: toBlockerView(query.error, query.refetch),
  };
}
