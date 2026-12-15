/**
 * How answers arrive: with pol, signed, through the API. The API still sends it as `intake` in
 * GET /api/catalog/site (`useAnswerIntake()` in the problems module) so older clients keep working.
 */
export type AnswerIntake = "pol";
