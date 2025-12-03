import {
	writeFileSync,
	mkdirSync,
	readdirSync,
	existsSync,
	unlinkSync,
} from "fs";
import { dirname, join } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Template for the API route
const routeTemplate = `export default defineEventHandler(() => {
  return { message: 'Hello from API route' };
});
`;

// Template for the Vue page
const pageTemplate = (number) => `<script setup lang="ts">
const { data } = await useFetch(\`/api/numbers/${number}\`);
</script>

<template>
	<div></div>
</template>
`;

// Path to the server/api/numbers directory
const apiDir = join(__dirname, "..", "server", "api", "numbers");
// Path to the pages/numbers directory
const pagesDir = join(__dirname, "..", "app", "pages", "numbers");

// Ensure the directories exist
mkdirSync(apiDir, { recursive: true });
mkdirSync(pagesDir, { recursive: true });

// Get the number of files to generate/delete from command line argument
const numFiles = parseInt(process.argv[2], 10);

if (isNaN(numFiles) || numFiles === 0) {
	console.error("Please provide a valid non-zero number as an argument.");
	console.error("Usage: node generate-routes.js <number>");
	console.error("  Positive number: generate that many files");
	console.error("  Negative number: delete that many files from the end");
	process.exit(1);
}

// Collect all numbered files from both directories
const getNumberedFiles = (dir, extension) => {
	if (!existsSync(dir)) {
		return [];
	}
	const files = readdirSync(dir);
	const numberedFiles = [];
	for (const file of files) {
		const match = file.match(/^(\d+)\./);
		if (match && file.endsWith(extension)) {
			const fileNumber = parseInt(match[1], 10);
			numberedFiles.push({ number: fileNumber, name: file });
		}
	}
	return numberedFiles.sort((a, b) => b.number - a.number); // Sort descending
};

if (numFiles < 0) {
	// Delete mode: remove the highest numbered files
	const numToDelete = Math.abs(numFiles);

	const apiFiles = getNumberedFiles(apiDir, ".ts");
	const pageFiles = getNumberedFiles(pagesDir, ".vue");

	// Get the files to delete (highest numbers)
	const filesToDelete = apiFiles.slice(0, numToDelete);

	if (filesToDelete.length === 0) {
		console.log("No files found to delete.");
		process.exit(0);
	}

	if (filesToDelete.length < numToDelete) {
		console.log(
			`Warning: Only ${filesToDelete.length} files found, but ${numToDelete} requested to delete.`
		);
	}

	console.log(`Deleting ${filesToDelete.length} files from the end...`);

	for (const file of filesToDelete) {
		// Delete API route
		const apiFilePath = join(apiDir, file.name);
		if (existsSync(apiFilePath)) {
			unlinkSync(apiFilePath);
			console.log(`Deleted: ${apiFilePath}`);
		}

		// Delete corresponding Vue page
		const pageFilePath = join(pagesDir, `${file.number}.vue`);
		if (existsSync(pageFilePath)) {
			unlinkSync(pageFilePath);
			console.log(`Deleted: ${pageFilePath}`);
		}
	}

	console.log(
		`Successfully deleted ${filesToDelete.length} API routes and pages.`
	);
} else {
	// Generate mode: create new files
	// Find the highest numbered file in the api/numbers directory
	let highestNumber = 0;

	if (existsSync(apiDir)) {
		const files = readdirSync(apiDir);

		for (const file of files) {
			// Match files that are just numbers followed by .ts (e.g., "1.ts", "204.ts")
			const match = file.match(/^(\d+)\.ts$/);
			if (match) {
				const fileNumber = parseInt(match[1], 10);
				if (fileNumber > highestNumber) {
					highestNumber = fileNumber;
				}
			}
		}
	}

	// Start from the next number after the highest
	const startNumber = highestNumber + 1;
	const endNumber = startNumber + numFiles - 1;

	console.log(`Found highest numbered file: ${highestNumber || "none"}`);
	console.log(
		`Generating ${numFiles} API routes and pages starting from ${startNumber}...`
	);

	// Generate the specified number of routes and pages
	for (let i = startNumber; i <= endNumber; i++) {
		// Generate API route
		const apiFilePath = join(apiDir, `${i}.ts`);
		writeFileSync(apiFilePath, routeTemplate, "utf8");

		// Generate Vue page
		const pageFilePath = join(pagesDir, `${i}.vue`);
		writeFileSync(pageFilePath, pageTemplate(i), "utf8");
	}

	console.log(
		`Successfully generated ${numFiles} API routes (${startNumber}-${endNumber}) in ${apiDir}`
	);
	console.log(
		`Successfully generated ${numFiles} Vue pages (${startNumber}-${endNumber}) in ${pagesDir}`
	);
}
