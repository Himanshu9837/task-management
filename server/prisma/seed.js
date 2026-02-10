const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

async function main() {
    const hashedPassword = await bcrypt.hash('password123', 10);

    // Create Users
    const alice = await prisma.user.upsert({
        where: { email: 'alice@example.com' },
        update: { password: hashedPassword },
        create: {
            email: 'alice@example.com',
            name: 'Alice Johnson',
            password: hashedPassword,
        },
    });

    const bob = await prisma.user.upsert({
        where: { email: 'bob@example.com' },
        update: { password: hashedPassword },
        create: {
            email: 'bob@example.com',
            name: 'Bob Smith',
            password: hashedPassword,
        },
    });

    // Create Tasks
    await prisma.task.create({
        data: {
            title: 'Fix Login Bug',
            description: 'The login button is not working on Safari.',
            status: 'PENDING',
            dueDate: new Date(new Date().setDate(new Date().getDate() + 2)), // Due in 2 days
            assignedById: alice.id,
            assignedToId: bob.id,
        },
    });

    await prisma.task.create({
        data: {
            title: 'Update Documentation',
            description: 'Add new API endpoints to the docs.',
            status: 'IN_PROGRESS',
            dueDate: new Date(new Date().setDate(new Date().getDate() - 1)), // Overdue
            assignedById: bob.id,
            assignedToId: alice.id,
        },
    });

    console.log('Seed data inserted');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
