import { CompanyProfile } from "../entities/company-profile.entity";

/*
 * Todas as operações valem para o usuário autenticado. O isolamento entre
 * usuários é responsabilidade da implementação (no Supabase, o RLS).
 */
export interface ProfileRepository {
  /** Perfil do usuário, ou `null` se ele ainda não o preencheu. */
  find(): Promise<CompanyProfile | null>;

  /** Cria o perfil do usuário ou atualiza o que já existe. */
  save(profile: CompanyProfile): Promise<void>;
}