import { useQueryStates } from "nuqs";

import { searchParams, urlKeys } from "@/config/search-params";

export const useFilterSearchParams = () =>
  useQueryStates(searchParams, { urlKeys });
