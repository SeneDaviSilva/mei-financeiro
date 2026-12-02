import { DasGuide } from "../entities/das-guide.entity";

/*
 * Todas as operações valem para o usuário autenticado. O isolamento entre
 * usuários é responsabilidade da implementação (no Supabase, o RLS).
 */
export interface DasGuideRepository {
  /** Retorna `null` se a guia não existir. */
  findById(id: string): Promise<DasGuide | null>;

  /** Guias do ano em ordem cronológica de competência (no máximo 12). */
  findByYear(year: number): Promise<readonly DasGuide[]>;

  /**
   * Persiste várias guias de uma vez. Guias cuja competência já existe são
   * ignoradas, o que torna a operação segura contra chamadas simultâneas.
   */
  addMany(guides: readonly DasGuide[]): Promise<void>;

  /** Lança `NotFoundError` se a guia não existir. */
  update(guide: DasGuide): Promise<void>;
}