import type { SupabaseClient } from "@supabase/supabase-js";
import { NotFoundError } from "../../../../domain/shared/errors/domain.error";
import type { DasGuide } from "../../../../domain/tax-compliance/entities/das-guide.entity";
import type { DasGuideRepository } from "../../../../domain/tax-compliance/repositories/das-guide.repository";
import { DatabaseError } from "../database-error";
import {
  DAS_GUIDE_COLUMNS,
  type DasGuideRow,
  toDasGuide,
  toDasGuideInsertRow,
  toDasGuideUpdateRow,
} from "../mappers/das-guide.mapper";
import { isUuid } from "../uuid";

export class SupabaseDasGuideRepository implements DasGuideRepository {
  constructor(private readonly client: SupabaseClient) {}

  async findById(id: string): Promise<DasGuide | null> {
    if (!isUuid(id)) {
      return null;
    }

    const { data, error } = await this.client
      .from("das_guides")
      .select(DAS_GUIDE_COLUMNS)
      .eq("id", id)
      .maybeSingle<DasGuideRow>();

    if (error) {
      throw new DatabaseError();
    }

    return data ? toDasGuide(data) : null;
  }

  async findByYear(year: number): Promise<readonly DasGuide[]> {
    const { data, error } = await this.client
      .from("das_guides")
      .select<string, DasGuideRow>(DAS_GUIDE_COLUMNS)
      .eq("competence_year", year)
      .order("competence_month", { ascending: true });

    if (error) {
      throw new DatabaseError();
    }

    return (data ?? []).map(toDasGuide);
  }

  async addMany(guides: readonly DasGuide[]): Promise<void> {
    if (guides.length === 0) {
      return;
    }

    const { error } = await this.client
      .from("das_guides")
      .upsert(guides.map(toDasGuideInsertRow), {
        onConflict: "user_id,competence_year,competence_month",
        ignoreDuplicates: true,
        defaultToNull: false,
      });

    if (error) {
      throw new DatabaseError();
    }
  }

  async update(guide: DasGuide): Promise<void> {
    if (!isUuid(guide.id)) {
      throw new NotFoundError("Guia do DAS não encontrada.");
    }

    const { data, error } = await this.client
      .from("das_guides")
      .update(toDasGuideUpdateRow(guide))
      .eq("id", guide.id)
      .select("id");

    if (error) {
      throw new DatabaseError();
    }
    if (!data || data.length === 0) {
      throw new NotFoundError("Guia do DAS não encontrada.");
    }
  }
}