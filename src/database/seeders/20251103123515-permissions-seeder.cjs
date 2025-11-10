module.exports = {
    up: (queryInterface, Sequelize) =>
        queryInterface.bulkInsert('permissions', [
            {
                key: 'users_stats',
                name: 'Users Stats Dashboard',
            },
            {
                key: 'app_page_stats',
                name: 'App Page Stats Dashboard',
            },
            {
                key: 'daily_signup_stats',
                name: 'Daily Signups Stats Dashboard',
            },
            {
                key: 'ai_prompt_stats',
                name: 'AI Prompt Stats Dashboard',
            },
            {
                key: 'add_patient',
                name: 'Add Patient',
            },
            {
                key: 'edit_patient',
                name: 'Edit Patient',
            },
            {
                key: 'assign_patient_pfplan',
                name: 'Assign Patient Personalized PF Plan',
            },
            {
                key: 'delete_patient',
                name: 'Delete Patient',
            },
            {
                key: 'invite_patient',
                name: 'Invite Patient',
            },
            {
                key: 'view_patient',
                name: 'View Patient',
            },
            {
                key: 'add_exercise',
                name: 'Add Exercise',
            },
            {
                key: 'edit_exercise',
                name: 'Edit Exercise',
            },
            {
                key: 'delete_exercise',
                name: 'Delete Exercise',
            },
            {
                key: 'view_exercise',
                name: 'View Exercise',
            },
            {
                key: 'add_workout',
                name: 'Add Workout',
            },
            {
                key: 'edit_workout',
                name: 'Edit Workout',
            },
            {
                key: 'delete_workout',
                name: 'Delete Workout',
            },
            {
                key: 'view_workout',
                name: 'View Workout',
            },
            {
                key: 'add_education',
                name: 'Add Education',
            },
            {
                key: 'edit_education',
                name: 'Edit Education',
            },
            {
                key: 'delete_education',
                name: 'Delete Education',
            },
            {
                key: 'view_education',
                name: 'View Education',
            },
            {
                key: 'add_pfplan',
                name: 'Add PF Plan',
            },
            {
                key: 'edit_pfplan',
                name: 'Edit PF Plan',
            },
            {
                key: 'delete_pfplan',
                name: 'Delete PF Plan',
            },
            {
                key: 'duplicate_pfplan',
                name: 'Duplicate PF Plan',
            },
            {
                key: 'view_pfplan',
                name: 'View PF Plan',
            },
            {
                key: 'view_visit',
                name: 'View Visit',
            },
            {
                key: 'view_visit_note',
                name: 'View Visit Notes',
            },
            {
                key: 'generate_visit_note',
                name: 'Generate Visit Notes',
            },
            {
                key: 'view_visit_transcription',
                name: 'View Visit Transcription',
            },
            {
                key: 'generate_visit_transcription',
                name: 'Generate Visit Transcription',
            },
            {
                key: 'cancel_visit',
                name: 'Cancel Visit',
            },
            {
                key: 'draft_visit',
                name: 'Draft Visit',
            },
            {
                key: 'complete_visit',
                name: 'Complete Visit',
            },
            {
                key: 'provider_chat',
                name: 'Provider Chat',
            },
            {
                key: 'group_chat',
                name: 'Group Chat',
            },
        ]),

    down: (queryInterface, Sequelize) => queryInterface.bulkDelete('permissions', null, {}),
};
