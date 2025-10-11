module.exports = {
    up: (queryInterface, Sequelize) =>
        queryInterface.bulkInsert('icd_codes', [
            { code: 'R10.2', name: 'Pelvic and perineal pain', description: 'Pelvic and perineal pain' },
            {
                code: 'M99.05',
                name: 'Segmental/somatic dysfunction, pelvic region',
                description: 'Segmental and somatic dysfunction of pelvic region',
            },
            { code: 'N81.84', name: 'Pelvic muscle wasting', description: 'Pelvic muscle wasting, muscle weakness, disuse atrophy' },
            {
                code: 'N81.89',
                name: 'Other female genital prolapse',
                description: 'Other female genital prolapse, including pelvic organ/perineal prolapse',
            },
            { code: 'N39.3', name: 'Stress incontinence (female)', description: 'Female stress incontinence' },
            { code: 'N39.41', name: 'Urge incontinence', description: 'Urge incontinence' },
            { code: 'N39.46', name: 'Mixed incontinence', description: 'Mixed incontinence (urge and stress)' },
            { code: 'R15', name: 'Fecal incontinence', description: 'Fecal incontinence' },
            { code: 'K59.00', name: 'Constipation, unspecified', description: 'Constipation, unspecified' },
            { code: 'K59.02', name: 'Outlet dysfunction constipation', description: 'Outlet dysfunction constipation' },
            { code: 'K58.9', name: 'Irritable bowel syndrome', description: 'Irritable bowel syndrome without diarrhea' },
            { code: 'N94.1', name: 'Dyspareunia', description: 'Painful intercourse' },
            { code: 'N94.2', name: 'Vaginismus', description: 'Vaginismus' },
            { code: 'N94.81', name: 'Vulvodynia', description: 'Vulvar pain syndrome' },
            { code: 'N42.81', name: 'Pelvic pain in males (Prostatodynia)', description: 'Prostatodynia (pelvic pain syndrome in males)' },
            { code: 'M53.3', name: 'Coccygodynia', description: 'Disorders of sacrococcygeal spine' },
            { code: 'N81.3', name: 'Complete uterovaginal prolapse', description: 'Complete (third degree) uterovaginal prolapse' },
            { code: 'N81.6', name: 'Rectocele', description: 'Posterior vaginal wall prolapse' },
            { code: 'N32.81', name: 'Overactive bladder', description: 'Detrusor muscle hyperactivity' },
            { code: 'N39.44', name: 'Nocturnal enuresis', description: 'Urinary incontinence at night' },
        ]),
    down: (queryInterface, Sequelize) => queryInterface.bulkDelete('icd_codes', null, {}),
};
