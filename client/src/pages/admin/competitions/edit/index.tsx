import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { ErrorNotice, Loading } from "../../../../components/ui";
import { get } from "../../../../lib/api";
import type { Competition } from "../../../../lib/types";
import { EventSubmitPage } from "../../../events/submit";

export function EditEventPage() {
  const { id } = useParams();
  const result = useQuery({
    queryKey: ["event", id],
    queryFn: () => get<Competition>("/competitions/" + id),
  });
  if (result.isPending) return <Loading />;
  if (!result.data) return <ErrorNotice error={result.error} />;
  return <EventSubmitPage key={id} competition={result.data} />;
}
