import { createFileRoute } from "@tanstack/react-router";
import { Desk } from "@/components/paperloop/desk";

export const Route = createFileRoute("/")({
  component: Desk,
});
