import type { SupabaseClient } from "@supabase/supabase-js";
import type { CompanyProfile } from "../../../../domain/identity/entities/company-profile.entity";
import type { ProfileRepository } from "../../../../domain/identity/repositories/profile.repository";
import { DatabaseError } from "../database-error";
import {
  PROFILE_COLUMNS,
  type ProfileRow,
  type ProfileWriteRow,
  toCompanyProfile,
  toProfileWriteRow,
} from "../mappers/profile.mapper";

export class SupabaseProfileRepository implements ProfileRepository {
  constructor(private readonly client: SupabaseClient) {}

  async find(): Promise<CompanyProfile | null> {
    const { data, error } = await this.client
      .from("company_profiles")
      .select(PROFILE_COLUMNS)
      .maybeSingle<ProfileRow>();

    if (error) {
      throw new DatabaseError();
    }

    return data ? toCompanyProfile(data) : null;
  }

  async save(profile: CompanyProfile): Promise<void> {
    const row = toProfileWriteRow(profile);

    if (await this.updateExisting(row)) {
      return;
    }

    const { error: insertError } = await this.client
      .from("company_profiles")
      .insert(row);

    if (!insertError) {
      return;
    }

    // Concorrência: outra requisição pode ter inserido o perfil entre o update e o insert.
    if (insertError.code === "23505" && (await this.updateExisting(row))) {
      return;
    }

    throw new DatabaseError();
  }

  private async updateExisting(row: ProfileWriteRow): Promise<boolean> {
    const { data, error } = await this.client
      .from("company_profiles")
      .update(row)
      .not("user_id", "is", null)
      .select("business_name");

    if (error) {
      throw new DatabaseError();
    }

    return Boolean(data && data.length > 0);
  }
}