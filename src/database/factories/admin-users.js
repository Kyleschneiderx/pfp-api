/* eslint-disable node/no-unpublished-import */
import { faker } from '@faker-js/faker';
import { Password } from '../../utils';
import { ADMIN_ACCOUNT_TYPE_ID, ROLES } from '../../constants/index.js';

export default ({ Users, UserProfiles, UserRoles }) => ({
    create: async (count = 1, options = {}) => {
        let created;
        const password = options.password || faker.internet.password();
        const roleId = options.role_id || ROLES.ADMIN;

        try {
            created = await Users.bulkCreate(
                Array.from({ length: count }, () => ({
                    email: count === 1 && options.email ? options.email : faker.internet.email(),
                    password: Password.generate(password),
                    account_type_id: ADMIN_ACCOUNT_TYPE_ID,
                    type_id: options.type_id || 1,
                    status_id: options.status_id || 1,
                    user_profile: {
                        name: options.name || faker.person.fullName(),
                        description: options.description || faker.lorem.paragraph(),
                        birthdate: options.birthdate || faker.date.birthdate(),
                        contact_number: options.contact_number || faker.phone.number(),
                    },
                })),
                {
                    include: [
                        {
                            model: UserProfiles,
                            as: 'user_profile',
                        },
                    ],
                },
            );

            if (roleId) {
                for (const user of created) {
                    await UserRoles.create({
                        user_id: user.id,
                        role_id: roleId,
                    });
                }
            }

            created = created.map((row) => {
                row.dataValues.password = password;
                return row;
            });
        } catch (error) {
            console.log(error);
        }

        return created.length === 1 ? created[0] : created;
    },
});
