export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'BowelDiaryEntries',
        {
            id: {
                autoIncrement: true,
                type: DataTypes.INTEGER,
                primaryKey: true,
            },
            user_id: {
                type: DataTypes.INTEGER,
                references: {
                    model: 'users',
                    key: 'id',
                },
            },
            diary_date: {
                type: DataTypes.DATEONLY,
            },
            woke_up_at: {
                type: DataTypes.STRING(5),
                allowNull: true,
            },
            went_to_sleep_at: {
                type: DataTypes.STRING(5),
                allowNull: true,
            },
            time_slots: {
                type: DataTypes.TEXT,
            },
            encrypt_meta: {
                type: DataTypes.JSON,
            },
            created_at: {
                type: DataTypes.DATE,
            },
            updated_at: {
                type: DataTypes.DATE,
            },
            deleted_at: {
                type: DataTypes.DATE,
            },
        },
        {
            sequelize,
            tableName: 'bowel_diary_entries',
            indexes: [
                {
                    name: 'bowel_diary_entries_user_id',
                    using: 'BTREE',
                    fields: [{ name: 'user_id' }],
                },
                {
                    name: 'bowel_diary_entries_user_id_diary_date',
                    using: 'BTREE',
                    fields: [{ name: 'user_id' }, { name: 'diary_date' }],
                },
            ],
            paranoid: true,
        },
    );
    model.associate = () => {
        const { BowelDiaryEntries, Users } = sequelize.models;
        BowelDiaryEntries.belongsTo(Users, { as: 'user', foreignKey: 'user_id' });
    };
    return model;
};
