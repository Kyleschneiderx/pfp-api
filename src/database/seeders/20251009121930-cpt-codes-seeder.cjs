module.exports = {
    up: (queryInterface, Sequelize) =>
        queryInterface.bulkInsert('cpt_codes', [
            {
                code: '97032',
                name: 'Electrical stimulation, manual',
                description: 'Application of a modality to one or more areas; electrical stimulation (manual), each 15 minutes',
                is_timed: true,
            },
            {
                code: '97033',
                name: 'Iontophoresis',
                description: 'Application of a modality to one or more areas; iontophoresis, each 15 minutes',
                is_timed: true,
            },
            {
                code: '97034',
                name: 'Contrast bath',
                description: 'Application of a modality to one or more areas; contrast baths, each 15 minutes',
                is_timed: true,
            },
            {
                code: '97035',
                name: 'Ultrasound',
                description: 'Application of a modality to one or more areas; ultrasound, each 15 minutes',
                is_timed: true,
            },
            {
                code: '97110',
                name: 'Therapeutic exercises',
                description: 'Therapeutic exercises to develop strength, endurance, range of motion and flexibility, each 15 minutes',
                is_timed: true,
            },
            {
                code: '97112',
                name: 'Neuromuscular re-education',
                description:
                    'Neuromuscular re-education of movement, balance, coordination, kinesthetic sense, posture, and/or proprioception, each 15 minutes',
                is_timed: true,
            },
            { code: '97113', name: 'Aquatic therapy', description: 'Aquatic therapy with therapeutic exercises, each 15 minutes', is_timed: true },
            { code: '97116', name: 'Gait training', description: 'Gait training therapy, including stair climbing, each 15 minutes', is_timed: true },
            {
                code: '97129',
                name: 'Cognitive function intervention',
                description: 'Therapeutic interventions focused on cognitive function, initial 15 minutes',
                is_timed: true,
            },
            {
                code: '97130',
                name: 'Cognitive function add-on',
                description: 'Each additional 15 minutes for cognitive function interventions',
                is_timed: true,
            },
            {
                code: '97140',
                name: 'Manual therapy',
                description: 'Manual therapy techniques (mobilization/manipulation, manual lymphatic drainage, manual traction), each 15 minutes',
                is_timed: true,
            },
            {
                code: '97150',
                name: 'Group therapeutic procedures',
                description: 'Therapeutic procedure(s), group (2 or more individuals)',
                is_timed: true,
            },
            {
                code: '97530',
                name: 'Therapeutic activities',
                description: 'Therapeutic activities, direct (one-on-one) patient contact, each 15 minutes',
                is_timed: true,
            },
            {
                code: '97535',
                name: 'Self-care/home management training',
                description: 'Self-care/home management training (e.g., activities of daily living, safety procedures), each 15 minutes',
                is_timed: true,
            },
            {
                code: '97542',
                name: 'Wheelchair management training',
                description: 'Wheelchair management (e.g., assessment, fitting, training), each 15 minutes',
                is_timed: true,
            },
            {
                code: '97750',
                name: 'Physical performance test',
                description:
                    'Physical performance test or measurement (e.g., musculoskeletal, functional capacity), with written report, each 15 minutes',
                is_timed: true,
            },
            {
                code: '97755',
                name: 'Assistive technology assessment',
                description: 'Assistive technology assessment, each 15 minutes',
                is_timed: true,
            },
            {
                code: '97760',
                name: 'Orthotic management',
                description: 'Orthotic management and training (initial encounter), each 15 minutes',
                is_timed: true,
            },
            {
                code: '97761',
                name: 'Prosthetic training',
                description: 'Prosthetic training, upper and/or lower extremity, each 15 minutes',
                is_timed: true,
            },
            {
                code: '90911',
                name: 'Biofeedback training',
                description: 'Biofeedback training, perineal muscles, anorectal or urethral',
                is_timed: true,
            },
            {
                code: '90912',
                name: 'Biofeedback, initial 15 min',
                description: 'Biofeedback training, any modality, initial 15 minutes',
                is_timed: true,
            },
            {
                code: '90913',
                name: 'Biofeedback, add’l 15 min',
                description: 'Biofeedback training, any modality, each additional 15 minutes',
                is_timed: true,
            },

            // --- Untimed Codes ---
            {
                code: '97010',
                name: 'Hot/cold packs',
                description: 'Application of a modality to one or more areas; hot or cold packs',
                is_timed: false,
            },
            {
                code: '97012',
                name: 'Mechanical traction',
                description: 'Application of a modality to one or more areas; traction, mechanical',
                is_timed: false,
            },
            {
                code: '97014',
                name: 'Electrical stimulation unattended',
                description: 'Application of a modality to one or more areas; electrical stimulation (unattended)',
                is_timed: false,
            },
            {
                code: 'G0283',
                name: 'Electrical stimulation unattended (Medicare)',
                description: 'Electrical stimulation (unattended), Medicare specific',
                is_timed: false,
            },
            {
                code: '97016',
                name: 'Vasopneumatic device',
                description: 'Application of a modality to one or more areas; vasopneumatic devices',
                is_timed: false,
            },
            {
                code: '97018',
                name: 'Paraffin bath therapy',
                description: 'Application of a modality to one or more areas; paraffin bath',
                is_timed: false,
            },
            { code: '97026', name: 'Infrared therapy', description: 'Application of a modality to one or more areas; infrared', is_timed: false },

            // --- PT Evaluation & Re-evaluation ---
            { code: '97161', name: 'PT evaluation, low complexity', description: 'Physical therapy evaluation, low complexity', is_timed: false },
            {
                code: '97162',
                name: 'PT evaluation, moderate complexity',
                description: 'Physical therapy evaluation, moderate complexity',
                is_timed: false,
            },
            { code: '97163', name: 'PT evaluation, high complexity', description: 'Physical therapy evaluation, high complexity', is_timed: false },
            { code: '97164', name: 'PT re-evaluation', description: 'Re-evaluation of physical therapy established plan of care', is_timed: false },

            // --- OT Evaluation & Re-evaluation ---
            { code: '97165', name: 'OT evaluation, low complexity', description: 'Occupational therapy evaluation, low complexity', is_timed: false },
            {
                code: '97166',
                name: 'OT evaluation, moderate complexity',
                description: 'Occupational therapy evaluation, moderate complexity',
                is_timed: false,
            },
            {
                code: '97167',
                name: 'OT evaluation, high complexity',
                description: 'Occupational therapy evaluation, high complexity',
                is_timed: false,
            },
            {
                code: '97168',
                name: 'OT re-evaluation',
                description: 'Re-evaluation of occupational therapy established plan of care',
                is_timed: false,
            },
        ]),
    down: (queryInterface, Sequelize) => queryInterface.bulkDelete('cpt_codes', null, {}),
};
