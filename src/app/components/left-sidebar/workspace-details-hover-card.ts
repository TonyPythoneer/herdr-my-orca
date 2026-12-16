import type { Color } from "gpui-kit";
import type { Port } from "@/app/services/workspace/ports";
import type { Review } from "@/app/components/left-sidebar/sidebar-projects-types";

export type Details = {
  id: string;
  title: string;
  branch: string | null;
  path: string | null;
  repository?: string | null;
  review: Review | null;
  openReview(review: Review): void;
  ports: Port[];
};

export type ReviewState = { label: string; icon: string; tone: Color };

export type ChecksState = { label: string; icon: string; tone: Color };
