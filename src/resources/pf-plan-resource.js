import Helper from '../utils/helper.js';
import BaseResource from './base-resource.js';
import ContentCategoryResource from './content-category-resource.js';
import PfPlanDailyResource from './pf-plan-daily-resource.js';

export default class PfPlanResource extends BaseResource {
    toJSON() {
        this.resource.photo = Helper.generateAssetUrl(this.resource.photo);

        this.resource.media_upload = Helper.generateAssetUrl(this.resource.media_upload);

        const latestUserPfPlanProgress = this.resource.user_pf_plan_progress?.[0];

        return {
            id: this.resource.id,
            provider_id: this.resource.provider_id ?? null,
            name: this.resource.name,
            description: this.resource.description,
            content: this.resource.content,
            user_id: this.resource.user_id,
            is_personalized: this.when(this.request?.auth?.user_id === this.resource.user_id, true, false),
            is_custom: this.resource.is_custom,
            trimester: this.resource.trimester,
            is_premium: this.resource.is_premium,
            is_selected: this.when(this.resource.user_pf_plan?.length, !!this.resource.user_pf_plan, false),
            photo: this.resource.photo,
            media_url: this.resource.media_url || null,
            media_upload: this.resource.media_upload,
            status_id: this.resource.status_id,
            status: this.when(this.resource.status, this.resource.status, null),
            is_favorite: this.when(this.resource.user_favorite_pf_plans?.length, this.resource.user_favorite_pf_plans?.[0]?.is_favorite, false),
            pf_plan_dailies: this.when(
                this.resource.pf_plan_dailies?.length,
                () => {
                    this.resource.pf_plan_dailies = this.resource.pf_plan_dailies?.map((r) => {
                        r.start_at = this.resource.start_at;

                        return r;
                    });

                    return PfPlanDailyResource.collection(this.resource.pf_plan_dailies);
                },
                null,
            ),
            categories: this.when(this.resource.categories, ContentCategoryResource.collection(this.resource.categories)),
            is_archived: !!this.resource.deleted_at,
            user_pf_plan_progress_percentage: this.when(
                latestUserPfPlanProgress,
                () => {
                    if (latestUserPfPlanProgress?.fulfilled === undefined && latestUserPfPlanProgress?.unfulfilled === undefined) return 0;

                    return Math.ceil(
                        (latestUserPfPlanProgress.fulfilled / (latestUserPfPlanProgress.fulfilled + latestUserPfPlanProgress.unfulfilled)) * 100,
                    );
                },
                0,
            ),

            start_at: this.when(this.resource.start_at, this.resource.start_at, undefined),
            created_at: this.resource.created_at,
            updated_at: this.resource.updated_at,
        };
    }
}
