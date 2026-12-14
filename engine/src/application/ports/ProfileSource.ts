import type { PipelineProfile } from '../../domain/PipelineProfile.ts';

// ENG-FR-09 / ENG-FR-15 — reads the host's pipeline.profile.
export interface ProfileSource {
    load(): PipelineProfile;
}
