export default (sequelize, DataTypes) => {
    const model = sequelize.define(
        'BladderDiaryEntries',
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
            time_slots: {
                type: DataTypes.TEXT,
            },
            pads_used: {
                type: DataTypes.INTEGER,
                allowNull: true,
            },
            diapers_used: {
                type: DataTypes.INTEGER,
                allowNull: true,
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
            tableName: 'bladder_diary_entries',
            indexes: [
                {
                    name: 'bladder_diary_entries_user_id',
                    using: 'BTREE',
                    fields: [{ name: 'user_id' }],
                },
                {
                    name: 'bladder_diary_entries_user_id_diary_date',
                    using: 'BTREE',
                    fields: [{ name: 'user_id' }, { name: 'diary_date' }],
                },
            ],
            paranoid: true,
        },
    );
    model.associate = () => {
        const { BladderDiaryEntries, Users } = sequelize.models;
        BladderDiaryEntries.belongsTo(Users, { as: 'user', foreignKey: 'user_id' });
    };
    return model;
};
