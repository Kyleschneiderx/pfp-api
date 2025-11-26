module.exports = {
    up: (queryInterface, Sequelize) =>
        queryInterface.bulkInsert('permissions', [
            {
                key: 'users_stats',
                group_name: 'Dashboard',
                name: 'Users Stats Dashboard',
            },
            {
                key: 'app_page_stats',
                group_name: 'Dashboard',
                name: 'App Page Stats Dashboard',
            },
            {
                key: 'daily_signup_stats',
                group_name: 'Dashboard',
                name: 'Daily Signups Stats Dashboard',
            },
            {
                key: 'ai_prompt_stats',
                group_name: 'Dashboard',
                name: 'AI Prompt Stats Dashboard',
            },
            {
                key: 'add_patient',
                group_name: 'Patients',
                name: 'Add Patient',
            },
            {
                key: 'edit_patient',
                group_name: 'Patients',
                name: 'Edit Patient',
            },
            {
                key: 'assign_patient_pfplan',
                group_name: 'Patients',
                name: 'Assign Patient Personalized PF Plan',
            },
            {
                key: 'delete_patient',
                group_name: 'Patients',
                name: 'Delete Patient',
            },
            {
                key: 'invite_patient',
                group_name: 'Patients',
                name: 'Invite Patient',
            },
            {
                key: 'view_patient',
                group_name: 'Patients',
                name: 'View Patient',
            },
            {
                key: 'add_exercise',
                group_name: 'Exercises',
                name: 'Add Exercise',
            },
            {
                key: 'edit_exercise',
                group_name: 'Exercises',
                name: 'Edit Exercise',
            },
            {
                key: 'delete_exercise',
                group_name: 'Exercises',
                name: 'Delete Exercise',
            },
            {
                key: 'view_exercise',
                group_name: 'Exercises',
                name: 'View Exercise',
            },
            {
                key: 'add_workout',
                group_name: 'Workouts',
                name: 'Add Workout',
            },
            {
                key: 'edit_workout',
                group_name: 'Workouts',
                name: 'Edit Workout',
            },
            {
                key: 'delete_workout',
                group_name: 'Workouts',
                name: 'Delete Workout',
            },
            {
                key: 'view_workout',
                group_name: 'Workouts',
                name: 'View Workout',
            },
            {
                key: 'add_education',
                group_name: 'Educations',
                name: 'Add Education',
            },
            {
                key: 'edit_education',
                group_name: 'Educations',
                name: 'Edit Education',
            },
            {
                key: 'delete_education',
                group_name: 'Educations',
                name: 'Delete Education',
            },
            {
                key: 'view_education',
                group_name: 'Educations',
                name: 'View Education',
            },
            {
                key: 'add_pfplan',
                group_name: 'PF Plans',
                name: 'Add PF Plan',
            },
            {
                key: 'edit_pfplan',
                group_name: 'PF Plans',
                name: 'Edit PF Plan',
            },
            {
                key: 'delete_pfplan',
                group_name: 'PF Plans',
                name: 'Delete PF Plan',
            },
            {
                key: 'duplicate_pfplan',
                group_name: 'PF Plans',
                name: 'Duplicate PF Plan',
            },
            {
                key: 'view_pfplan',
                group_name: 'PF Plans',
                name: 'View PF Plan',
            },
            {
                key: 'view_visit',
                group_name: 'Telehealth',
                name: 'View Visit',
            },
            {
                key: 'view_visit_note',
                group_name: 'Telehealth',
                name: 'View Visit Notes',
            },
            {
                key: 'generate_visit_note',
                group_name: 'Telehealth',
                name: 'Generate Visit Notes',
            },
            {
                key: 'view_visit_transcription',
                group_name: 'Telehealth',
                name: 'View Visit Transcription',
            },
            {
                key: 'generate_visit_transcription',
                group_name: 'Telehealth',
                name: 'Generate Visit Transcription',
            },
            {
                key: 'cancel_visit',
                group_name: 'Telehealth',
                name: 'Cancel Visit',
            },
            {
                key: 'draft_visit',
                group_name: 'Telehealth',
                name: 'Draft Visit',
            },
            {
                key: 'complete_visit',
                group_name: 'Telehealth',
                name: 'Complete Visit',
            },
            {
                key: 'provider_chat',
                group_name: 'Support Chat',
                name: 'Provider Chat',
            },
            {
                key: 'group_chat',
                group_name: 'Support Chat',
                name: 'Group Chat',
            },
        ]),

    down: (queryInterface, Sequelize) => queryInterface.bulkDelete('permissions', null, {}),
};
