import Helper from '../utils/helper.js';
import BaseResource from './base-resource.js';
import ContentCategoryResource from './content-category-resource.js';

export default class EducationResource extends BaseResource {
    toJSON() {
        this.resource.photo = Helper.generateAssetUrl(this.resource.photo);

        this.resource.media_upload = Helper.generateAssetUrl(this.resource.media_upload);

        return {
            id: this.resource.id,
            title: this.resource.title,
            description: this.resource.description,
            content: this.resource.content,
            status_id: this.resource.status_id,
            status: this.when(this.resource.status, this.resource.status),
            is_favorite: this.when(this.resource.is_favorite, this.resource.is_favorite, false),
            reference_pf_plan_id: this.resource.reference_pf_plan_id,
            media_url: this.resource.media_url || null,
            photo: this.resource.photo,
            media_upload: this.resource.media_upload,
            categories: this.when(this.resource.categories, ContentCategoryResource.collection(this.resource.categories)),
            created_at: this.resource.created_at,
            updated_at: this.resource.updated_at,
        };
    }
}
