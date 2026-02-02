import users from './users.js';
import adminUsers from './admin-users.js';
import bladderDiary from './bladder-diary.js';
import bowelDiary from './bowel-diary.js';
import exercises from './exercises.js';
import workouts from './workouts.js';
import educations from './educations.js';
import pfPlans from './pf-plans.js';
import sequelize from '../../common/database/sequelize.js';

export const userFactory = users({ ...sequelize.models });
export const adminUserFactory = adminUsers({ ...sequelize.models });
export const bladderDiaryFactory = bladderDiary({ ...sequelize.models });
export const bowelDiaryFactory = bowelDiary({ ...sequelize.models });
export const exerciseFactory = exercises({ ...sequelize.models });
export const workoutFactory = workouts({ ...sequelize.models });
export const educationFactory = educations({ ...sequelize.models });
export const pfPlanFactory = pfPlans({ ...sequelize.models });
