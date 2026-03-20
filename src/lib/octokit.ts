import { Octokit } from "@octokit/rest";

export function makeOctokit(accessToken?: string): Octokit {
  return new Octokit({ auth: accessToken });
}
